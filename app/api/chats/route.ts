import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
const createSchema = z.object({ title: z.string().trim().min(1).max(80), kind: z.enum(["group", "channel"]).default("group") }).strict();
export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data, error } = await supabase.from("nexus_members").select("role,joined_at,nexus_conversations(id,kind,title,description,created_at,created_by)").eq("user_id", user.id).order("joined_at", { ascending: false });
  if (error) return NextResponse.json({ error: "CHAT_LIST_FAILED", message: error.message }, { status: 500 });
  return NextResponse.json({ data: data ?? [] });
}
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  const { data: conversation, error } = await supabase.from("nexus_conversations").insert({ ...parsed.data, created_by: user.id }).select("id,kind,title,description,created_at").single();
  if (error) return NextResponse.json({ error: "CHAT_CREATE_FAILED", message: error.message }, { status: 400 });
  const { error: memberError } = await supabase.from("nexus_members").insert({ conversation_id: conversation.id, user_id: user.id, role: "owner" });
  if (memberError) return NextResponse.json({ error: "CHAT_MEMBER_CREATE_FAILED", message: memberError.message, conversation }, { status: 500 });
  return NextResponse.json({ data: conversation }, { status: 201 });
}
