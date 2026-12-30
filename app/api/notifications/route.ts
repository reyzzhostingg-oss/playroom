import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const markSchema = z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() }).strict();

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase
    .from("nexus_notifications")
    .select("id,title,body,data,read_at,created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: "NOTIFICATIONS_READ_FAILED", message: error.message }, { status: 500 });
  const notifications = data ?? [];
  return NextResponse.json({
    data: notifications,
    unread_count: notifications.filter(item => !item.read_at).length
  });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = markSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (!parsed.data.id && !parsed.data.all)) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.success ? undefined : parsed.error.flatten() }, { status: 400 });
  }

  let query = supabase.from("nexus_notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  if (parsed.data.id) query = query.eq("id", parsed.data.id);
  const { data, error } = await query.select("id,read_at");
  if (error) return NextResponse.json({ error: "NOTIFICATION_UPDATE_FAILED", message: error.message }, { status: 400 });
  return NextResponse.json({ data: data ?? [] });
}
