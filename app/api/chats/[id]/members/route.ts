import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const addSchema = z.object({ username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/) }).strict();

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_CONVERSATION_ID" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.from("nexus_members")
    .select("user_id,role,joined_at").eq("conversation_id", id).order("joined_at");
  if (error) return NextResponse.json({ error: "MEMBERS_READ_FAILED", message: error.message }, { status: 403 });

  const ids = (data ?? []).map(item => item.user_id);
  const { data: profiles, error: profileError } = ids.length
    ? await supabase.from("nexus_profiles").select("id,username,display_name,avatar_url").in("id", ids)
    : { data: [], error: null };
  if (profileError) return NextResponse.json({ error: "MEMBER_PROFILES_READ_FAILED", message: profileError.message }, { status: 500 });

  const signedProfiles = await Promise.all((profiles ?? []).map(async profile => {
    const path = profile.avatar_url?.startsWith(`${profile.id}/`) ? profile.avatar_url : null;
    if (!path) return profile;
    const { data: signed } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60);
    return { ...profile, avatar_url: signed?.signedUrl ?? null };
  }));
  const byId = new Map(signedProfiles.map(profile => [profile.id, profile]));
  return NextResponse.json({
    data: (data ?? []).map(member => ({
      ...member,
      profile: byId.get(member.user_id) ?? null,
      is_me: member.user_id === user.id
    }))
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_CONVERSATION_ID" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });

  const username = parsed.data.username.toLowerCase();
  const { data: target, error: targetError } = await supabase.from("nexus_profiles")
    .select("id,username,display_name").eq("username", username).maybeSingle();
  if (targetError) return NextResponse.json({ error: "USER_LOOKUP_FAILED", message: targetError.message }, { status: 500 });
  if (!target) return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  if (target.id === user.id) return NextResponse.json({ error: "ALREADY_YOU" }, { status: 400 });

  const { data, error } = await supabase.rpc("nexus_add_group_member", {
    p_conversation_id: id,
    p_target_user_id: target.id
  });
  if (error) {
    const message = error.message || "MEMBER_ADD_FAILED";
    const status = message.includes("ALREADY_MEMBER") ? 409
      : message.includes("ONLY_GROUP_OWNER") || message.includes("FRIENDSHIP_REQUIRED") || message.includes("USER_UNAVAILABLE") ? 403
      : message.includes("CONVERSATION_NOT_FOUND") ? 404 : 400;
    return NextResponse.json({ error: message.split(":")[0], message }, { status });
  }

  return NextResponse.json({ data }, { status: 201 });
}
