import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const adminRoles = new Set(["owner", "super_admin", "admin"]);
async function getAdminClient() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { response: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }) };
  }
  const { data: roleRow, error: roleError } = await supabase
    .from("nexus_user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (roleError) {
    return { response: NextResponse.json({ error: "ROLE_CHECK_FAILED", message: roleError.message }, { status: 500 }) };
  }
  if (!roleRow || !adminRoles.has(roleRow.role)) {
    return {
      response: NextResponse.json({
        error: "ADMIN_REQUIRED",
        message: "Akun ini belum diberi role owner, super_admin, atau admin.",
        user_id: user.id
      }, { status: 403 })
    };
  }
  return { supabase, user, role: roleRow.role };
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("maintenance"),
    enabled: z.boolean(),
    message: z.string().trim().min(1).max(240)
  }).strict(),
  z.object({
    action: z.literal("verification"),
    username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/),
    verified: z.boolean(),
    reason: z.string().trim().max(240).default(""),
    permanent: z.boolean().default(false)
  }).strict()
]);

export async function GET() {
  const auth = await getAdminClient();
  if ("response" in auth) return auth.response;
  const { supabase, role } = auth;

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [
    maintenance,
    settings,
    flags,
    logs,
    verified,
    totalUsers,
    newUsers,
    totalMessages,
    totalGroups,
    totalChannels,
    totalCommunities,
    totalGames,
    totalCalls
  ] = await Promise.all([
    supabase.from("nexus_maintenance").select("id,enabled,message,starts_at,ends_at,updated_at").eq("id", true).maybeSingle(),
    supabase.from("nexus_app_settings").select("key,value,updated_at").order("key").limit(100),
    supabase.from("nexus_feature_flags").select("feature_key,enabled,config,updated_at").order("feature_key").limit(100),
    supabase.from("nexus_admin_logs").select("id,actor_id,action,target_type,target_id,metadata,created_at").order("created_at", { ascending: false }).limit(40),
    supabase.from("nexus_verified_users").select("user_id,verified_by,reason,verified_at,permanent").order("verified_at", { ascending: false }).limit(100),
    supabase.from("nexus_profiles").select("id", { count: "exact", head: true }),
    supabase.from("nexus_profiles").select("id", { count: "exact", head: true }).gte("created_at", sevenDaysAgo),
    supabase.from("nexus_messages").select("id", { count: "exact", head: true }),
    supabase.from("nexus_conversations").select("id", { count: "exact", head: true }).eq("kind", "group"),
    supabase.from("nexus_conversations").select("id", { count: "exact", head: true }).eq("kind", "channel"),
    supabase.from("nexus_communities").select("id", { count: "exact", head: true }),
    supabase.from("nexus_game_rooms").select("id", { count: "exact", head: true }),
    supabase.from("nexus_calls").select("id", { count: "exact", head: true })
  ]);

  const errors = [maintenance.error, settings.error, flags.error, logs.error, verified.error, totalUsers.error, newUsers.error, totalMessages.error, totalGroups.error, totalChannels.error, totalCommunities.error, totalGames.error, totalCalls.error].filter(Boolean);
  if (errors.length) {
    return NextResponse.json({ error: "ADMIN_DATA_READ_FAILED", message: errors[0]?.message }, { status: 500 });
  }

  const verifiedIds = (verified.data ?? []).map(row => row.user_id);
  const actorIds = [...new Set((logs.data ?? []).map(row => row.actor_id).filter(Boolean))] as string[];
  const profileIds = [...new Set([...verifiedIds, ...actorIds])];
  const { data: profiles, error: profilesError } = profileIds.length
    ? await supabase.from("nexus_profiles").select("id,username,display_name,avatar_url").in("id", profileIds)
    : { data: [], error: null };
  if (profilesError) {
    return NextResponse.json({ error: "ADMIN_PROFILE_READ_FAILED", message: profilesError.message }, { status: 500 });
  }
  const profileById = new Map((profiles ?? []).map(profile => [profile.id, profile]));

  return NextResponse.json({
    data: {
      role,
      stats: {
        total_users: totalUsers.count ?? 0,
        new_users_7d: newUsers.count ?? 0,
        total_messages: totalMessages.count ?? 0,
        total_groups: totalGroups.count ?? 0,
        total_channels: totalChannels.count ?? 0,
        total_communities: totalCommunities.count ?? 0,
        total_game_rooms: totalGames.count ?? 0,
        total_calls: totalCalls.count ?? 0,
        online_users: null
      },
      maintenance: maintenance.data,
      settings: settings.data ?? [],
      feature_flags: flags.data ?? [],
      verified_users: (verified.data ?? []).map(row => ({
        ...row,
        profile: profileById.get(row.user_id) ?? null
      })),
      audit_logs: (logs.data ?? []).map(row => ({
        ...row,
        actor: row.actor_id ? profileById.get(row.actor_id) ?? null : null
      }))
    }
  });
}

export async function PATCH(request: Request) {
  const auth = await getAdminClient();
  if ("response" in auth) return auth.response;
  const { supabase, user } = auth;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.action === "maintenance") {
    const { data, error } = await supabase.from("nexus_maintenance").update({
      enabled: parsed.data.enabled,
      message: parsed.data.message,
      updated_by: user.id,
      updated_at: new Date().toISOString()
    }).eq("id", true).select("id,enabled,message,updated_at").single();
    if (error) return NextResponse.json({ error: "MAINTENANCE_UPDATE_FAILED", message: error.message }, { status: 400 });

    const { error: auditError } = await supabase.from("nexus_admin_logs").insert({
      actor_id: user.id,
      action: parsed.data.enabled ? "maintenance_enabled" : "maintenance_disabled",
      target_type: "app",
      target_id: "maintenance",
      metadata: { message: parsed.data.message }
    });
    if (auditError) {
      return NextResponse.json({ error: "AUDIT_LOG_FAILED", message: auditError.message, data }, { status: 500 });
    }
    return NextResponse.json({ data });
  }

  const { data: target, error: targetError } = await supabase.from("nexus_profiles")
    .select("id,username,display_name").eq("username", parsed.data.username.toLowerCase()).maybeSingle();
  if (targetError) return NextResponse.json({ error: "USER_LOOKUP_FAILED", message: targetError.message }, { status: 500 });
  if (!target) return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });

  if (parsed.data.verified) {
    const { error } = await supabase.from("nexus_verified_users").upsert({
      user_id: target.id,
      verified_by: user.id,
      reason: parsed.data.reason,
      permanent: parsed.data.permanent,
      verified_at: new Date().toISOString()
    }, { onConflict: "user_id" });
    if (error) return NextResponse.json({ error: "VERIFICATION_SAVE_FAILED", message: error.message }, { status: 400 });
  } else {
    const { error } = await supabase.from("nexus_verified_users").delete().eq("user_id", target.id);
    if (error) return NextResponse.json({ error: "VERIFICATION_REMOVE_FAILED", message: error.message }, { status: 400 });
  }

  const { error: auditError } = await supabase.from("nexus_admin_logs").insert({
    actor_id: user.id,
    action: parsed.data.verified ? "user_verified" : "user_unverified",
    target_type: "user",
    target_id: target.id,
    metadata: { username: target.username, reason: parsed.data.reason, permanent: parsed.data.permanent }
  });
  if (auditError) return NextResponse.json({ error: "AUDIT_LOG_FAILED", message: auditError.message }, { status: 500 });

  return NextResponse.json({ data: { ...target, verified: parsed.data.verified, permanent: parsed.data.permanent } });
}
