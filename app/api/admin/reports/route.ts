import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const staffRoles = new Set(["owner", "super_admin", "admin", "moderator"]);

async function getStaff() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { response: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }) };
  const { data: roleRow, error } = await supabase.from("nexus_user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (error) return { response: NextResponse.json({ error: "ROLE_CHECK_FAILED" }, { status: 500 }) };
  if (!roleRow || !staffRoles.has(roleRow.role)) return { response: NextResponse.json({ error: "STAFF_REQUIRED" }, { status: 403 }) };
  return { supabase, user, role: roleRow.role };
}

const updateSchema = z.object({
  status: z.enum(["open", "reviewing", "resolved", "dismissed"]),
  assignToMe: z.boolean().optional().default(false)
}).strict();

export async function GET(request: Request) {
  const auth = await getStaff();
  if ("response" in auth) return auth.response;
  const params = new URL(request.url).searchParams;
  const status = params.get("status") ?? "all";
  const allowedStatuses = new Set(["all", "open", "reviewing", "resolved", "dismissed"]);
  if (!allowedStatuses.has(status)) return NextResponse.json({ error: "INVALID_STATUS" }, { status: 400 });

  let query = auth.supabase.from("nexus_reports")
    .select("id,reporter_id,target_user_id,message_id,category,details,status,assigned_to,created_at,updated_at")
    .order("created_at", { ascending: false }).limit(100);
  if (status !== "all") query = query.eq("status", status);
  const { data: reports, error } = await query;
  if (error) return NextResponse.json({ error: "REPORTS_READ_FAILED" }, { status: 500 });

  const ids = [...new Set((reports ?? []).flatMap(row => [row.reporter_id, row.target_user_id, row.assigned_to].filter(Boolean)))];
  const { data: profiles, error: profileError } = ids.length
    ? await auth.supabase.from("nexus_profiles").select("id,username,display_name").in("id", ids)
    : { data: [], error: null };
  if (profileError) return NextResponse.json({ error: "REPORT_PROFILES_READ_FAILED" }, { status: 500 });
  const profileMap = new Map((profiles ?? []).map(profile => [profile.id, profile]));

  return NextResponse.json({
    data: (reports ?? []).map(report => ({
      ...report,
      reporter: profileMap.get(report.reporter_id) ?? null,
      target: report.target_user_id ? profileMap.get(report.target_user_id) ?? null : null,
      assignee: report.assigned_to ? profileMap.get(report.assigned_to) ?? null : null
    })),
    role: auth.role
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request) {
  const auth = await getStaff();
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "INVALID_REPORT_ID" }, { status: 400 });

  const update: { status: string; assigned_to?: string | null; updated_at: string } = {
    status: parsed.data.status,
    updated_at: new Date().toISOString()
  };
  if (parsed.data.assignToMe) update.assigned_to = auth.user.id;

  const { data, error } = await auth.supabase.from("nexus_reports").update(update)
    .eq("id", id).select("id,category,status,assigned_to,updated_at").maybeSingle();
  if (error) return NextResponse.json({ error: "REPORT_UPDATE_FAILED" }, { status: 400 });
  if (!data) return NextResponse.json({ error: "REPORT_NOT_FOUND_OR_FORBIDDEN" }, { status: 404 });

  const { error: auditError } = await auth.supabase.from("nexus_admin_logs").insert({
    actor_id: auth.user.id,
    action: "report_status_updated",
    target_type: "report",
    target_id: id,
    metadata: { status: data.status, assigned_to: data.assigned_to, category: data.category }
  });
  if (auditError) return NextResponse.json({ error: "REPORT_UPDATED_AUDIT_FAILED", message: "Status tersimpan, tetapi pencatatan audit gagal. Hubungi Owner." }, { status: 500 });

  return NextResponse.json({ data });
}
