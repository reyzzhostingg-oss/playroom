import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "INVALID_CONVERSATION_ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: streak, error } = await supabase.from("nexus_streaks")
    .select("id,conversation_id,current_count,best_count,last_activity_date,updated_at")
    .eq("conversation_id", id).maybeSingle();
  if (error) return NextResponse.json({ error: "STREAK_READ_FAILED", message: error.message }, { status: 403 });

  if (!streak) return NextResponse.json({ data: null });
  const { data: history, error: historyError } = await supabase.from("nexus_streak_history")
    .select("activity_date").eq("streak_id", streak.id)
    .order("activity_date", { ascending: false }).limit(30);
  if (historyError) return NextResponse.json({ error: "STREAK_HISTORY_READ_FAILED", message: historyError.message }, { status: 403 });

  return NextResponse.json({ data: { ...streak, history: history ?? [] } });
}
