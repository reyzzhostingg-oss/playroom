import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
const messageSchema = z.object({ body: z.string().trim().min(1).max(4000), reply_to: z.string().uuid().optional() }).strict();
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data, error } = await supabase.from("nexus_messages").select("id,conversation_id,sender_id,body,reply_to,created_at").eq("conversation_id", id).order("created_at", { ascending: true }).limit(100);
  if (error) return NextResponse.json({ error: "MESSAGE_READ_FAILED", message: error.message }, { status: 403 });
  return NextResponse.json({ data: data ?? [] });
}
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const parsed = messageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  const { data, error } = await supabase.from("nexus_messages").insert({ conversation_id: id, sender_id: user.id, ...parsed.data }).select("id,conversation_id,sender_id,body,reply_to,created_at").single();
  if (error) return NextResponse.json({ error: "MESSAGE_SEND_FAILED", message: error.message }, { status: 403 });
  return NextResponse.json({ data }, { status: 201 });
}
