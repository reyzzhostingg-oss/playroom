import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const allowedRoles = new Set(["owner", "super_admin", "admin"]);

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const { data: actorRole, error: roleError } = await supabase
    .from("nexus_user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    return NextResponse.json({ error: "ROLE_CHECK_FAILED" }, { status: 500 });
  }
  if (!actorRole || !allowedRoles.has(actorRole.role)) {
    return NextResponse.json({ error: "ADMIN_REQUIRED" }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, 24);
  const limit = Math.min(Math.max(Number(params.get("limit")) || 25, 1), 50);
  const offset = Math.max(Number(params.get("offset")) || 0, 0);

  let query = supabase
    .from("nexus_profiles")
    .select("id,username,display_name,avatar_url,created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (q) query = query.ilike("username", `%${q.replace(/[%_]/g, "")}%`);

  const { data: profiles, count, error } = await query;
  if (error) {
    return NextResponse.json({ error: "USER_LIST_FAILED" }, { status: 500 });
  }

  const ids = (profiles ?? []).map((profile) => profile.id);
  const [roles, verified, sanctions] = ids.length
    ? await Promise.all([
        supabase.from("nexus_user_roles").select("user_id,role").in("user_id", ids),
        supabase.from("nexus_verified_users").select("user_id").in("user_id", ids),
        supabase.from("nexus_user_sanctions").select("user_id,action,reason,expires_at,created_at").in("user_id", ids).order("created_at", { ascending: false })
      ])
    : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];

  if (roles.error || verified.error || sanctions.error) {
    return NextResponse.json({ error: "USER_METADATA_FAILED" }, { status: 500 });
  }

  const roleMap = new Map((roles.data ?? []).map((row) => [row.user_id, row.role]));
  const verifiedSet = new Set((verified.data ?? []).map((row) => row.user_id));
  const latestSanction = new Map<string, { action: string; reason: string; expires_at: string | null; created_at: string }>();
  for (const row of sanctions.data ?? []) if (!latestSanction.has(row.user_id)) latestSanction.set(row.user_id, row);

  return NextResponse.json({
    data: (profiles ?? []).map((profile) => {
      const sanction = latestSanction.get(profile.id) ?? null;
      const isActiveSanction = !!sanction && sanction.action !== "unban" &&
        (!sanction.expires_at || new Date(sanction.expires_at).getTime() > Date.now());
      return {
        ...profile,
        role: roleMap.get(profile.id) ?? "user",
        verified: verifiedSet.has(profile.id),
        sanction: isActiveSanction ? sanction : null
      };
    }),
    role: actorRole.role,
    pagination: { total: count ?? 0, limit, offset, has_more: offset + limit < (count ?? 0) }
  }, { headers: { "Cache-Control": "private, no-store" } });
}
