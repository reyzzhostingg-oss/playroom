import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ title: z.string().trim().min(1).max(80).default("Percakapan baru") }).strict();

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data, error } = await supabase.from("nexus_ai_threads")
    .select("id,title,created_at,updated_at").eq("user_id", user.id)
    .order("updated_at", { ascending: false }).limit(40);
  if (error) return NextResponse.json({ error: "AI_THREADS_READ_FAILED", message: error.message }, { status: 500 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null) ?? {});
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  const { data, error } = await supabase.from("nexus_ai_threads")
    .insert({ user_id: user.id, title: parsed.data.title })
    .select("id,title,created_at,updated_at").single();
  if (error) return NextResponse.json({ error: "AI_THREAD_CREATE_FAILED", message: error.message }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
