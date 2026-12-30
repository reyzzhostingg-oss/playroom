import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ community_id: z.string().uuid() }).strict();

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = schema.safeParse({ community_id: id });
  if (!parsed.success) return NextResponse.json({ error: "INVALID_COMMUNITY_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.rpc("nexus_join_community", { p_community_id: id });
  if (error) return NextResponse.json({ error: "COMMUNITY_JOIN_FAILED", message: error.message }, { status: error.message.includes("COMMUNITY_NOT_FOUND") ? 404 : 400 });
  return NextResponse.json({ data });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = schema.safeParse({ community_id: id });
  if (!parsed.success) return NextResponse.json({ error: "INVALID_COMMUNITY_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.rpc("nexus_leave_community", { p_community_id: id });
  if (error) return NextResponse.json({ error: "COMMUNITY_LEAVE_FAILED", message: error.message }, { status: 400 });
  return NextResponse.json({ data });
}
