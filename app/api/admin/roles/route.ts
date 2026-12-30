import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data: actor, error: roleError } = await supabase.from("nexus_user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (roleError) return NextResponse.json({ error: "ROLE_CHECK_FAILED" }, { status: 500 });
  if (actor?.role !== "owner") return NextResponse.json({ error: "OWNER_REQUIRED" }, { status: 403 });

  const params = new URL(request.url).searchParams;
  const q = (params.get("q") || "").trim().slice(0, 24);
  let profileQuery = supabase.from("nexus_profiles").select("id,username,display_name,avatar_url,created_at").order("created_at", { ascending: false }).limit(100);
  if (q) profileQuery = profileQuery.ilike("username", `%${q.replace(/[%_]/g, "")}%`);
  const { data: profiles, error: profileError } = await profileQuery;
  if (profileError) return NextResponse.json({ error: "ROLE_PROFILES_READ_FAILED" }, { status: 500 });
  const ids = (profiles ?? []).map(row => row.id);
  const { data: roles, error } = ids.length
    ? await supabase.from("nexus_user_roles").select("user_id,role,updated_at").in("user_id", ids)
    : { data: [], error: null };
  if (error) return NextResponse.json({ error: "ROLES_READ_FAILED" }, { status: 500 });
  const byId = new Map((roles ?? []).map(row => [row.user_id, row]));
  return NextResponse.json({
    data: (profiles ?? []).map(profile => ({ user_id: profile.id, role: byId.get(profile.id)?.role ?? "user", updated_at: byId.get(profile.id)?.updated_at ?? profile.created_at, profile })),
    total: profiles?.length ?? 0
  }, { headers: { "Cache-Control": "private, no-store" } });
}

const schema = z.object({ userId: z.string().uuid(), role: z.enum(["owner","super_admin","admin","moderator","support","user"]) }).strict();

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data: actor, error: roleError } = await supabase.from("nexus_user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (roleError) return NextResponse.json({ error: "ROLE_CHECK_FAILED" }, { status: 500 });
  if (actor?.role !== "owner") return NextResponse.json({ error: "OWNER_REQUIRED" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  if (parsed.data.userId === user.id) return NextResponse.json({ error: "CANNOT_CHANGE_OWN_ROLE" }, { status: 400 });
  const { data, error } = await supabase.rpc("set_nexus_user_role", { p_target_user_id: parsed.data.userId, p_new_role: parsed.data.role });
  if (error) {
    const status = error.message.includes("LAST_OWNER_PROTECTED") ? 409 : error.message.includes("OWNER_REQUIRED") ? 403 : 400;
    return NextResponse.json({ error: "ROLE_UPDATE_FAILED", message: error.message }, { status });
  }
  return NextResponse.json({ data });
}
