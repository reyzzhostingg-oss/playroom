import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_TOURNAMENT_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data, error } = await supabase.rpc("nexus_start_tournament", { p_tournament_id: id });
  if (error) return NextResponse.json({ error: "TOURNAMENT_START_FAILED", message: error.message }, { status: 409 });
  return NextResponse.json({ data });
}
