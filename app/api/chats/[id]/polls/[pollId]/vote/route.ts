import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ option_index: z.number().int().min(0).max(5) }).strict();

export async function POST(request: Request, context: { params: Promise<{ id: string; pollId: string }> }) {
  const { id, pollId } = await context.params;
  if (!z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(pollId).success) {
    return NextResponse.json({ error: "INVALID_ID" }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

  const { data: poll, error: pollError } = await supabase.from("nexus_polls")
    .select("id,options").eq("id", pollId).eq("conversation_id", id).maybeSingle();
  if (pollError) return NextResponse.json({ error: "POLL_READ_FAILED", message: pollError.message }, { status: 403 });
  if (!poll) return NextResponse.json({ error: "POLL_NOT_FOUND" }, { status: 404 });
  const options = Array.isArray(poll.options) ? poll.options as string[] : [];
  if (parsed.data.option_index >= options.length) {
    return NextResponse.json({ error: "OPTION_NOT_FOUND" }, { status: 400 });
  }

  const { error } = await supabase.from("nexus_poll_votes").upsert({
    poll_id: pollId,
    user_id: user.id,
    option_index: parsed.data.option_index
  }, { onConflict: "poll_id,user_id" });
  if (error) return NextResponse.json({ error: "POLL_VOTE_FAILED", message: error.message }, { status: error.code === "42501" ? 403 : 400 });
  return NextResponse.json({ data: { success: true, option_index: parsed.data.option_index } });
}
