import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const allowed = ["👍","❤️","😂","😮","🎉","🔥","👏","💯"] as const;
const schema = z.object({ emoji: z.enum(allowed) }).strict();

export async function POST(request: Request, context: { params: Promise<{ id: string; messageId: string }> }) {
  const { id, messageId } = await context.params;
  if (!z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(messageId).success) {
    return NextResponse.json({ error: "INVALID_ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

  const { data: message, error: messageError } = await supabase.from("nexus_messages")
    .select("id").eq("id", messageId).eq("conversation_id", id).maybeSingle();
  if (messageError) return NextResponse.json({ error: "MESSAGE_READ_FAILED", message: messageError.message }, { status: 403 });
  if (!message) return NextResponse.json({ error: "MESSAGE_NOT_FOUND" }, { status: 404 });

  const { data: existing, error: existingError } = await supabase.from("nexus_message_reactions")
    .select("message_id").eq("message_id", messageId).eq("user_id", user.id).eq("emoji", parsed.data.emoji).maybeSingle();
  if (existingError) return NextResponse.json({ error: "REACTION_READ_FAILED", message: existingError.message }, { status: 403 });

  if (existing) {
    const { error } = await supabase.from("nexus_message_reactions")
      .delete().eq("message_id", messageId).eq("user_id", user.id).eq("emoji", parsed.data.emoji);
    if (error) return NextResponse.json({ error: "REACTION_REMOVE_FAILED", message: error.message }, { status: 400 });
    return NextResponse.json({ data: { active: false, emoji: parsed.data.emoji } });
  }

  const { error } = await supabase.from("nexus_message_reactions").insert({
    message_id: messageId,
    user_id: user.id,
    emoji: parsed.data.emoji
  });
  if (error) {
    if (error.code === "23505") return NextResponse.json({ data: { active: true, emoji: parsed.data.emoji } });
    return NextResponse.json({ error: "REACTION_ADD_FAILED", message: error.message }, { status: 400 });
  }
  return NextResponse.json({ data: { active: true, emoji: parsed.data.emoji } }, { status: 201 });
}
