import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  question: z.string().trim().min(3).max(200),
  options: z.array(z.string().trim().min(1).max(80)).min(2).max(6)
}).strict();

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "INVALID_CONVERSATION_ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: polls, error } = await supabase.from("nexus_polls")
    .select("id,conversation_id,created_by,question,options,created_at")
    .eq("conversation_id", id).order("created_at", { ascending: false }).limit(30);
  if (error) return NextResponse.json({ error: "POLL_READ_FAILED", message: error.message }, { status: 403 });

  const pollIds = (polls ?? []).map(poll => poll.id);
  const { data: votes, error: voteError } = pollIds.length
    ? await supabase.from("nexus_poll_votes").select("poll_id,user_id,option_index").in("poll_id", pollIds)
    : { data: [], error: null };
  if (voteError) return NextResponse.json({ error: "POLL_VOTES_READ_FAILED", message: voteError.message }, { status: 403 });

  const voteRows = votes ?? [];
  const data = (polls ?? []).map(poll => {
    const options = Array.isArray(poll.options) ? poll.options as string[] : [];
    const pollVotes = voteRows.filter(vote => vote.poll_id === poll.id);
    return {
      ...poll,
      options: options.map((label, index) => ({
        index, label,
        count: pollVotes.filter(vote => vote.option_index === index).length
      })),
      total_votes: pollVotes.length,
      my_vote: pollVotes.find(vote => vote.user_id === user.id)?.option_index ?? null
    };
  });

  return NextResponse.json({ data });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "INVALID_CONVERSATION_ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  }

  const options = parsed.data.options.map(option => option.trim());
  if (new Set(options.map(option => option.toLocaleLowerCase())).size !== options.length) {
    return NextResponse.json({ error: "DUPLICATE_OPTIONS" }, { status: 400 });
  }

  const { data, error } = await supabase.from("nexus_polls").insert({
    conversation_id: id,
    created_by: user.id,
    question: parsed.data.question,
    options
  }).select("id,conversation_id,created_by,question,options,created_at").single();

  if (error) return NextResponse.json({ error: "POLL_CREATE_FAILED", message: error.message }, { status: error.code === "42501" ? 403 : 400 });
  return NextResponse.json({ data: { ...data, total_votes: 0, my_vote: null } }, { status: 201 });
}
