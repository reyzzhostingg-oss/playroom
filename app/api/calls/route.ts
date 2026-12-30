import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const createSchema = z.object({
  conversation_id: z.string().uuid(),
  call_type: z.enum(["voice", "video"])
}).strict();

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const conversationId = new URL(request.url).searchParams.get("conversation_id");
  if (!conversationId || !z.string().uuid().safeParse(conversationId).success) {
    return NextResponse.json({ error: "INVALID_CONVERSATION_ID" }, { status: 400 });
  }

  const { data: membership, error: membershipError } = await supabase
    .from("nexus_members")
    .select("conversation_id")
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) {
    return NextResponse.json({ error: "CALL_MEMBERSHIP_CHECK_FAILED" }, { status: 500 });
  }
  if (!membership) {
    return NextResponse.json({ error: "CALL_ACCESS_DENIED" }, { status: 403 });
  }

  const { data, error } = await supabase.from("nexus_calls")
    .select("id,conversation_id,started_by,call_type,status,started_at,ended_at")
    .eq("conversation_id", conversationId)
    .in("status", ["ringing", "active"])
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: "CALL_READ_FAILED", message: error.message }, { status: 500 });
  }
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  }

  const { data: membership, error: membershipError } = await supabase
    .from("nexus_members")
    .select("conversation_id")
    .eq("conversation_id", parsed.data.conversation_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) {
    return NextResponse.json({ error: "CALL_MEMBERSHIP_CHECK_FAILED" }, { status: 500 });
  }
  if (!membership) {
    return NextResponse.json({ error: "CALL_ACCESS_DENIED" }, { status: 403 });
  }

  const { data: existing } = await supabase.from("nexus_calls").select("id")
    .eq("conversation_id", parsed.data.conversation_id)
    .in("status", ["ringing", "active"])
    .limit(1)
    .maybeSingle();
  if (existing) {
    return NextResponse.json({ error: "CALL_ALREADY_ACTIVE", data: existing }, { status: 409 });
  }

  const { data, error } = await supabase.from("nexus_calls").insert({
    conversation_id: parsed.data.conversation_id,
    started_by: user.id,
    call_type: parsed.data.call_type,
    status: "ringing"
  }).select("id,conversation_id,started_by,call_type,status,started_at,ended_at").single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "CALL_ALREADY_ACTIVE" }, { status: 409 });
    }
    return NextResponse.json({ error: "CALL_CREATE_FAILED", message: error.message }, { status: 400 });
  }

  const { error: pushError } = await supabase.functions.invoke("nexus-push-send", {
    body: { conversation_id: data.conversation_id, call_id: data.id }
  });
  if (pushError) {
    // Push delivery is best-effort; the call itself must remain available.
    console.error("Call push notification failed", pushError.message);
  }

  return NextResponse.json({ data }, { status: 201 });
}
