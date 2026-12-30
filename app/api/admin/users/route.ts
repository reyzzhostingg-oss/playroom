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
  const [roles, verified] = ids.length
    ? await Promise.all([
        supabase.from("nexus_user_roles").select("user_id,role").in("user_id", ids),
        supabase.from("nexus_verified_users").select("user_id").in("user_id", ids)
      ])
    : [{ data: [], error: null }, { data: [], error: null }];

  if (roles.error || verified.error) {
    return NextResponse.json({ error: "USER_METADATA_FAILED" }, { status: 500 });
  }

  const roleMap = new Map((roles.data ?? []).map((row) => [row.user_id, row.role]));
  const verifiedSet = new Set((verified.data ?? []).map((row) => row.user_id));

  return NextResponse.json({
    data: (profiles ?? []).map((profile) => ({
      ...profile,
      role: roleMap.get(profile.id) ?? "user",
      verified: verifiedSet.has(profile.id)
    })),
    pagination: { total: count ?? 0, limit, offset, has_more: offset + limit < (count ?? 0) }
  }, { headers: { "Cache-Control": "private, no-store" } });
}
