import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
const roles = new Set(["owner","super_admin","admin"]);
export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data: actor, error: roleError } = await supabase.from("nexus_user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (roleError) return NextResponse.json({ error: "ROLE_CHECK_FAILED" }, { status: 500 });
  if (!actor || !roles.has(actor.role)) return NextResponse.json({ error: "ADMIN_REQUIRED" }, { status: 403 });
  const { data, error } = await supabase.rpc("admin_economy_overview", { p_limit: 50 });
  if (error) return NextResponse.json({ error: "ECONOMY_OVERVIEW_FAILED", message: error.message }, { status: 500 });
  return NextResponse.json({ data }, { headers: { "Cache-Control": "private, no-store" } });
}
