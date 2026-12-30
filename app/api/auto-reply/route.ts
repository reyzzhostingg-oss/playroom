import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  enabled: z.boolean(),
  message: z.string().trim().min(1).max(500)
}).strict();

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.from("nexus_auto_replies")
    .select("enabled,message").eq("user_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "AUTO_REPLY_READ_FAILED", message: error.message }, { status: 500 });
  return NextResponse.json({ data: data ?? {
    enabled: false,
    message: "Terima kasih sudah menghubungi saya. Saya akan membalas segera."
  }});
}

export async function PUT(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  }

  const { data, error } = await supabase.from("nexus_auto_replies").upsert({
    user_id: user.id,
    enabled: parsed.data.enabled,
    message: parsed.data.message
  }, { onConflict: "user_id" }).select("enabled,message").single();

  if (error) return NextResponse.json({ error: "AUTO_REPLY_SAVE_FAILED", message: error.message }, { status: error.code === "42501" ? 403 : 400 });
  return NextResponse.json({ data });
}
