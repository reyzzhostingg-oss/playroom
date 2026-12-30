import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data: actor, error: roleError } = await supabase.from("nexus_user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (roleError) return NextResponse.json({ error: "ROLE_CHECK_FAILED" }, { status: 500 });
  if (actor?.role !== "owner") return NextResponse.json({ error: "OWNER_REQUIRED" }, { status: 403 });
  const { data: roles, error } = await supabase.from("nexus_user_roles").select("user_id,role,updated_at").order("updated_at", { ascending: false }).limit(250);
  if (error) return NextResponse.json({ error: "ROLES_READ_FAILED" }, { status: 500 });
  const ids = (roles ?? []).map(row => row.user_id);
  const { data: profiles, error: profileError } = ids.length
    ? await supabase.from("nexus_profiles").select("id,username,display_name,avatar_url").in("id", ids)
    : { data: [], error: null };
  if (profileError) return NextResponse.json({ error: "ROLE_PROFILES_READ_FAILED" }, { status: 500 });
  const byId = new Map((profiles ?? []).map(row => [row.id, row]));
  return NextResponse.json({ data: (roles ?? []).map(row => ({ ...row, profile: byId.get(row.user_id) ?? null })), allowed_roles: ["owner","super_admin","admin","moderator","support","user"] }, { headers: { "Cache-Control": "private, no-store" } });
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
