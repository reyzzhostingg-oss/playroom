import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const actionSchema = z.object({ action: z.enum(["join","end","reject"]) }).strict();

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_CALL_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.from("nexus_calls")
    .select("id,conversation_id,started_by,call_type,status,started_at,ended_at")
    .eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: "CALL_READ_FAILED", message: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "CALL_NOT_FOUND" }, { status: 404 });
  const { data: membership } = await supabase.from("nexus_members").select("conversation_id")
    .eq("conversation_id", data.conversation_id).eq("user_id", user.id).maybeSingle();
  if (!membership) return NextResponse.json({ error: "CALL_ACCESS_DENIED" }, { status: 403 });
  return NextResponse.json({ data, current_user_id: user.id });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_CALL_ID" }, { status: 400 });
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: call, error: readError } = await supabase.from("nexus_calls")
    .select("id,conversation_id,status,started_by").eq("id", id).maybeSingle();
  if (readError) return NextResponse.json({ error: "CALL_READ_FAILED", message: readError.message }, { status: 500 });
  if (!call) return NextResponse.json({ error: "CALL_NOT_FOUND" }, { status: 404 });
  const { data: membership } = await supabase.from("nexus_members").select("conversation_id")
    .eq("conversation_id", call.conversation_id).eq("user_id", user.id).maybeSingle();
  if (!membership) return NextResponse.json({ error: "CALL_ACCESS_DENIED" }, { status: 403 });

  if (parsed.data.action === "reject") {
    if (call.started_by === user.id) {
      return NextResponse.json({ error: "CALLER_CANNOT_REJECT_OWN_CALL" }, { status: 403 });
    }
    if (call.status !== "ringing") {
      return NextResponse.json({ error: "CALL_NOT_RINGING" }, { status: 409 });
    }
    const { data: rejected, error: rejectError } = await supabase.from("nexus_calls")
      .update({ status: "rejected", ended_at: new Date().toISOString() })
      .eq("id", id).eq("status", "ringing")
      .select("id,status,ended_at").maybeSingle();
    if (rejectError) return NextResponse.json({ error: "CALL_REJECT_FAILED", message: rejectError.message }, { status: 400 });
    if (!rejected) return NextResponse.json({ error: "CALL_ALREADY_HANDLED" }, { status: 409 });
    return NextResponse.json({ data: rejected });
  }

  if (parsed.data.action === "join") {
    if (call.status === "ended" || call.status === "missed" || call.status === "rejected") {
      return NextResponse.json({ error: "CALL_ALREADY_ENDED" }, { status: 409 });
    }

    // The caller's own room entry must not mark the invitation as accepted.
    // Keep it ringing until a different conversation member joins.
    if (call.status === "ringing" && call.started_by === user.id) {
      return NextResponse.json({ data: { id, status: "ringing" } });
    }

    if (call.status === "ringing") {
      const { data: updated, error } = await supabase.from("nexus_calls")
        .update({ status: "active" }).eq("id", id).eq("status", "ringing")
        .select("id,status").maybeSingle();
      if (error) return NextResponse.json({ error: "CALL_JOIN_FAILED", message: error.message }, { status: 400 });
      if (updated) return NextResponse.json({ data: updated });
      return NextResponse.json({ error: "CALL_ALREADY_HANDLED" }, { status: 409 });
    }

    return NextResponse.json({ data: { id, status: call.status } });
  }

  if (call.status === "ended") return NextResponse.json({ data: { id, status: "ended" } });
  const { data: updated, error } = await supabase.from("nexus_calls")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("id", id).select("id,status,ended_at").maybeSingle();
  if (error) return NextResponse.json({ error: "CALL_END_FAILED", message: error.message }, { status: 400 });
  if (!updated) return NextResponse.json({ error: "CALL_UPDATE_FORBIDDEN" }, { status: 403 });
  return NextResponse.json({ data: updated });
}
