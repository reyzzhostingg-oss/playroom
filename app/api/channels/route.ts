import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    title: z.string().trim().min(3).max(80),
    description: z.string().trim().max(280).default("")
  }).strict(),
  z.object({
    action: z.literal("join"),
    channel_id: z.string().uuid()
  }).strict()
]);

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: channels, error } = await supabase.from("nexus_conversations")
    .select("id,title,description,created_by,created_at")
    .eq("kind", "channel")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: "CHANNELS_READ_FAILED", message: error.message }, { status: 500 });

  const ids = (channels ?? []).map(channel => channel.id);
  const { data: memberships, error: membershipError } = ids.length
    ? await supabase.from("nexus_members").select("conversation_id,role").eq("user_id", user.id).in("conversation_id", ids)
    : { data: [], error: null };
  if (membershipError) return NextResponse.json({ error: "CHANNEL_MEMBERSHIP_READ_FAILED", message: membershipError.message }, { status: 500 });

  const memberMap = new Map((memberships ?? []).map(member => [member.conversation_id, member.role]));
  return NextResponse.json({
    data: (channels ?? []).map(channel => ({
      ...channel,
      membership_role: memberMap.get(channel.id) ?? null,
      is_owner: channel.created_by === user.id
    }))
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });

  if (parsed.data.action === "create") {
    const { data, error } = await supabase.rpc("nexus_create_public_channel", {
      p_title: parsed.data.title,
      p_description: parsed.data.description
    });
    if (error) return NextResponse.json({ error: "CHANNEL_CREATE_FAILED", message: error.message }, { status: 400 });
    return NextResponse.json({ data: { id: data } }, { status: 201 });
  }

  const { data: channel, error: channelError } = await supabase.from("nexus_conversations")
    .select("id,kind").eq("id", parsed.data.channel_id).eq("kind", "channel").maybeSingle();
  if (channelError || !channel) return NextResponse.json({ error: "CHANNEL_NOT_FOUND" }, { status: 404 });

  const { error } = await supabase.from("nexus_members").insert({
    conversation_id: channel.id,
    user_id: user.id,
    role: "member"
  });
  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "ALREADY_MEMBER" }, { status: 409 });
    return NextResponse.json({ error: "CHANNEL_JOIN_FAILED", message: error.message }, { status: 400 });
  }
  return NextResponse.json({ data: { channel_id: channel.id, joined: true } }, { status: 201 });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const body = await request.json().catch(() => null) as { channel_id?: unknown } | null;
  if (!body || typeof body.channel_id !== "string" || !z.string().uuid().safeParse(body.channel_id).success) {
    return NextResponse.json({ error: "INVALID_CHANNEL_ID" }, { status: 400 });
  }

  const { data: channel, error: channelError } = await supabase.from("nexus_conversations")
    .select("id,kind,created_by").eq("id", body.channel_id).eq("kind", "channel").maybeSingle();
  if (channelError || !channel) return NextResponse.json({ error: "CHANNEL_NOT_FOUND" }, { status: 404 });
  if (channel.created_by === user.id) return NextResponse.json({ error: "OWNER_CANNOT_LEAVE_CHANNEL" }, { status: 409 });

  const { error } = await supabase.from("nexus_members")
    .delete().eq("conversation_id", channel.id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "CHANNEL_LEAVE_FAILED", message: error.message }, { status: 400 });
  return NextResponse.json({ data: { channel_id: channel.id, left: true } });
}
