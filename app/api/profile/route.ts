import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
const updateSchema = z.object({
  display_name: z.string().trim().min(1).max(48).optional(),
  bio: z.string().trim().max(240).optional(),
  avatar_url: z.string().url().max(2048).nullable().optional()
}).strict();
export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED", message: "Silakan masuk." }, { status: 401 });
  const { data, error } = await supabase.from("nexus_profiles").select("id,username,display_name,avatar_url,bio,created_at").eq("id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "PROFILE_READ_FAILED", message: error.message }, { status: 500 });
  return NextResponse.json({ data });
}
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  const { data, error } = await supabase.from("nexus_profiles").update(parsed.data).eq("id", user.id).select("id,username,display_name,avatar_url,bio").single();
  if (error) return NextResponse.json({ error: "PROFILE_UPDATE_FAILED", message: error.message }, { status: 400 });
  return NextResponse.json({ data });
}
