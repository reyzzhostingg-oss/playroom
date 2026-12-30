import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  endpoint: z.string().url().max(2048).refine(value => value.startsWith("https://")),
  expirationTime: z.number().int().positive().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(20).max(500),
    auth: z.string().min(10).max(200)
  }).strict()
}).strict();

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { count, error } = await supabase.from("nexus_push_subscriptions")
    .select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "PUSH_STATUS_FAILED", message: error.message }, { status: 500 });
  return NextResponse.json({ data: { enabled: (count ?? 0) > 0, devices: count ?? 0 } });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_SUBSCRIPTION", details: parsed.error.flatten() }, { status: 400 });
  }

  const { data, error } = await supabase.from("nexus_push_subscriptions").upsert({
    user_id: user.id,
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    expiration_time: parsed.data.expirationTime ? new Date(parsed.data.expirationTime).toISOString() : null,
    user_agent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
    updated_at: new Date().toISOString()
  }, { onConflict: "endpoint" }).select("id").single();

  if (error) return NextResponse.json({ error: "PUSH_SUBSCRIBE_FAILED", message: error.message }, { status: error.code === "42501" ? 403 : 400 });
  return NextResponse.json({ data: { enabled: true, id: data.id } }, { status: 201 });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const body = await request.json().catch(() => null) as { endpoint?: unknown } | null;
  if (!body || typeof body.endpoint !== "string" || !body.endpoint.startsWith("https://") || body.endpoint.length > 2048) {
    return NextResponse.json({ error: "INVALID_ENDPOINT" }, { status: 400 });
  }

  const { error } = await supabase.from("nexus_push_subscriptions")
    .delete().eq("user_id", user.id).eq("endpoint", body.endpoint);
  if (error) return NextResponse.json({ error: "PUSH_UNSUBSCRIBE_FAILED", message: error.message }, { status: 400 });
  return NextResponse.json({ data: { enabled: false } });
}
