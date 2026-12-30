import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("suspend"), reason: z.string().trim().min(3).max(300), durationHours: z.number().int().min(1).max(720) }).strict(),
  z.object({ action: z.literal("ban"), reason: z.string().trim().min(3).max(300) }).strict(),
  z.object({ action: z.literal("unban"), reason: z.string().trim().min(3).max(300) }).strict()
]);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: actorRole, error: actorRoleError } = await supabase.from("nexus_user_roles")
    .select("role").eq("user_id", user.id).maybeSingle();
  if (actorRoleError) return NextResponse.json({ error: "ROLE_CHECK_FAILED" }, { status: 500 });
  if (!actorRole || !["owner", "super_admin"].includes(actorRole.role)) {
    return NextResponse.json({ error: "OWNER_OR_SUPER_ADMIN_REQUIRED" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "INVALID_USER_ID" }, { status: 400 });
  if (id === user.id) return NextResponse.json({ error: "CANNOT_SANCTION_SELF" }, { status: 400 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });

  const { data: target, error: targetError } = await supabase.from("nexus_profiles")
    .select("id,username,display_name").eq("id", id).maybeSingle();
  if (targetError) return NextResponse.json({ error: "TARGET_LOOKUP_FAILED" }, { status: 500 });
  if (!target) return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });

  const { data: targetRole, error: targetRoleError } = await supabase.from("nexus_user_roles")
    .select("role").eq("user_id", id).maybeSingle();
  if (targetRoleError) return NextResponse.json({ error: "TARGET_ROLE_LOOKUP_FAILED" }, { status: 500 });
  if (targetRole?.role === "owner") return NextResponse.json({ error: "OWNER_ACCOUNT_PROTECTED" }, { status: 403 });
  if (targetRole?.role === "super_admin" && actorRole.role !== "owner") {
    return NextResponse.json({ error: "OWNER_REQUIRED_FOR_SUPER_ADMIN_SANCTION" }, { status: 403 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "AUTH_ADMIN_NOT_CONFIGURED", message: "Tambahkan SUPABASE_SERVICE_ROLE_KEY di environment server agar tindakan akun dapat diterapkan." }, { status: 503 });
  }

  const authAdmin = createSupabaseClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const action = parsed.data.action;
  const banDuration = action === "suspend" ? `${parsed.data.durationHours}h` : action === "ban" ? "876000h" : "none";
  const { error: authUpdateError } = await authAdmin.auth.admin.updateUserById(id, { ban_duration: banDuration });
  if (authUpdateError) return NextResponse.json({ error: "AUTH_ACCOUNT_UPDATE_FAILED", message: authUpdateError.message }, { status: 400 });

  const expiresAt = action === "suspend"
    ? new Date(Date.now() + parsed.data.durationHours * 60 * 60 * 1000).toISOString()
    : null;
  const { error: historyError } = await supabase.from("nexus_user_sanctions").insert({
    user_id: id,
    action,
    reason: parsed.data.reason,
    expires_at: expiresAt,
    actor_id: user.id
  });
  if (historyError) {
    return NextResponse.json({ error: "SANCTION_HISTORY_FAILED", message: "Status Auth berubah, tetapi riwayat audit gagal tersimpan. Periksa database segera." }, { status: 500 });
  }

  const { error: auditError } = await supabase.from("nexus_admin_logs").insert({
    actor_id: user.id,
    action: action === "unban" ? "user_unbanned" : action === "ban" ? "user_banned" : "user_suspended",
    target_type: "user",
    target_id: id,
    metadata: { username: target.username, reason: parsed.data.reason, expires_at: expiresAt }
  });
  if (auditError) return NextResponse.json({ error: "ADMIN_AUDIT_FAILED", message: "Perubahan akun tersimpan, tetapi log admin gagal. Periksa database segera." }, { status: 500 });

  return NextResponse.json({ data: { user_id: id, username: target.username, action, expires_at: expiresAt } });
}
