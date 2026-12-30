import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
const allowed = new Set(["owner","super_admin","admin"]);
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data: actor, error: roleError } = await supabase.from("nexus_user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (roleError) return NextResponse.json({ error: "ROLE_CHECK_FAILED" }, { status: 500 });
  if (!actor || !allowed.has(actor.role)) return NextResponse.json({ error: "ADMIN_REQUIRED" }, { status: 403 });
  const params = new URL(request.url).searchParams;
  const limit = Math.min(Math.max(Number(params.get("limit")) || 50, 1), 100);
  const offset = Math.max(Number(params.get("offset")) || 0, 0);
  const action = (params.get("action") || "").trim().slice(0, 80);
  let query = supabase.from("nexus_admin_logs").select("id,actor_id,action,target_type,target_id,metadata,created_at", { count: "exact" }).order("created_at", { ascending: false }).range(offset, offset + limit - 1);
  if (action) query = query.ilike("action", `%${action.replace(/[%_]/g, "")}%`);
  const { data: logs, count, error } = await query;
  if (error) return NextResponse.json({ error: "AUDIT_READ_FAILED" }, { status: 500 });
  const ids = [...new Set((logs ?? []).map(row => row.actor_id).filter(Boolean))] as string[];
  const { data: profiles, error: profileError } = ids.length ? await supabase.from("nexus_profiles").select("id,username,display_name").in("id", ids) : { data: [], error: null };
  if (profileError) return NextResponse.json({ error: "AUDIT_ACTORS_READ_FAILED" }, { status: 500 });
  const byId = new Map((profiles ?? []).map(row => [row.id, row]));
  return NextResponse.json({ data: (logs ?? []).map(row => ({ ...row, actor: row.actor_id ? byId.get(row.actor_id) ?? null : null })), pagination: { total: count ?? 0, limit, offset, has_more: offset + limit < (count ?? 0) } }, { headers: { "Cache-Control": "private, no-store" } });
}
