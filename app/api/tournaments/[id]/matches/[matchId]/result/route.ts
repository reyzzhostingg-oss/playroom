import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ winner_id: z.string().uuid() }).strict();

export async function PATCH(request: Request, context: { params: Promise<{ id: string; matchId: string }> }) {
  const { id, matchId } = await context.params;
  if (!z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(matchId).success) {
    return NextResponse.json({ error: "INVALID_MATCH_ID" }, { status: 400 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: match } = await supabase.from("nexus_tournament_matches").select("id")
    .eq("id", matchId).eq("tournament_id", id).maybeSingle();
  if (!match) return NextResponse.json({ error: "MATCH_NOT_FOUND" }, { status: 404 });

  const { data, error } = await supabase.rpc("nexus_tournament_record_result", {
    p_match_id: matchId,
    p_winner_id: parsed.data.winner_id
  });
  if (error) return NextResponse.json({ error: "MATCH_RESULT_REJECTED", message: error.message }, { status: 409 });
  return NextResponse.json({ data });
}
