import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_TOURNAMENT_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data, error } = await supabase.rpc("nexus_join_tournament", { p_tournament_id: id });
  if (error) {
    const status = error.message.includes("TOURNAMENT_NOT_FOUND") ? 404 : 409;
    return NextResponse.json({ error: "TOURNAMENT_JOIN_FAILED", message: error.message }, { status });
  }
  return NextResponse.json({ data });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_TOURNAMENT_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data, error } = await supabase.rpc("nexus_leave_tournament", { p_tournament_id: id });
  if (error) return NextResponse.json({ error: "TOURNAMENT_LEAVE_FAILED", message: error.message }, { status: 409 });
  return NextResponse.json({ data });
}
