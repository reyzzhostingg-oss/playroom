import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const addSchema = z.object({ username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/) }).strict();

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_CONVERSATION_ID" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.from("nexus_members")
    .select("user_id,role,joined_at").eq("conversation_id", id).order("joined_at");
  if (error) return NextResponse.json({ error: "MEMBERS_READ_FAILED", message: error.message }, { status: 403 });

  const ids = (data ?? []).map(item => item.user_id);
  const { data: profiles, error: profileError } = ids.length
    ? await supabase.from("nexus_profiles").select("id,username,display_name,avatar_url").in("id", ids)
    : { data: [], error: null };
  if (profileError) return NextResponse.json({ error: "MEMBER_PROFILES_READ_FAILED", message: profileError.message }, { status: 500 });

  const byId = new Map((profiles ?? []).map(profile => [profile.id, profile]));
  return NextResponse.json({
    data: (data ?? []).map(member => ({
      ...member,
      profile: byId.get(member.user_id) ?? null,
      is_me: member.user_id === user.id
    }))
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_CONVERSATION_ID" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });

  const { data: conversation, error: conversationError } = await supabase.from("nexus_conversations")
    .select("id,kind,created_by").eq("id", id).maybeSingle();
  if (conversationError || !conversation) return NextResponse.json({ error: "CONVERSATION_NOT_FOUND" }, { status: 404 });
  if (conversation.kind === "direct") return NextResponse.json({ error: "DIRECT_CHAT_HAS_NO_MEMBERS_INVITES" }, { status: 400 });
  if (conversation.created_by !== user.id) return NextResponse.json({ error: "ONLY_GROUP_OWNER_CAN_ADD_MEMBERS" }, { status: 403 });

  const username = parsed.data.username.toLowerCase();
  const { data: target, error: targetError } = await supabase.from("nexus_profiles")
    .select("id,username,display_name").eq("username", username).maybeSingle();
  if (targetError) return NextResponse.json({ error: "USER_LOOKUP_FAILED", message: targetError.message }, { status: 500 });
  if (!target) return NextResponse.json({ error: "USER_NOT_FOUND" }, { status: 404 });
  if (target.id === user.id) return NextResponse.json({ error: "ALREADY_YOU" }, { status: 400 });

  const { data: friendship, error: friendshipError } = await supabase.from("nexus_friend_requests")
    .select("id").eq("status", "accepted")
    .or(`and(sender_id.eq.${user.id},receiver_id.eq.${target.id}),and(sender_id.eq.${target.id},receiver_id.eq.${user.id})`)
    .limit(1).maybeSingle();
  if (friendshipError) return NextResponse.json({ error: "FRIENDSHIP_CHECK_FAILED", message: friendshipError.message }, { status: 500 });
  if (!friendship) return NextResponse.json({ error: "FRIENDSHIP_REQUIRED" }, { status: 403 });

  const { data: blocked, error: blockError } = await supabase.from("nexus_blocks")
    .select("blocker_id").or(`and(blocker_id.eq.${user.id},blocked_id.eq.${target.id}),and(blocker_id.eq.${target.id},blocked_id.eq.${user.id})`)
    .limit(1).maybeSingle();
  if (blockError) return NextResponse.json({ error: "BLOCK_CHECK_FAILED", message: blockError.message }, { status: 500 });
  if (blocked) return NextResponse.json({ error: "USER_UNAVAILABLE" }, { status: 403 });

  const { error: insertError } = await supabase.from("nexus_members").insert({
    conversation_id: id,
    user_id: target.id,
    role: "member"
  });
  if (insertError) {
    const status = insertError.code === "23505" ? 409 : insertError.code === "42501" ? 403 : 400;
    return NextResponse.json({ error: insertError.code === "23505" ? "ALREADY_MEMBER" : "MEMBER_ADD_FAILED", message: insertError.message }, { status });
  }

  await supabase.from("nexus_notifications").insert({
    user_id: target.id,
    title: "Ditambahkan ke grup",
    body: `Kamu ditambahkan ke ${conversation.kind === "channel" ? "channel" : "grup"} NEXUS CHAT.`,
    data: { type: "group_invite", conversation_id: id }
  }).then(() => undefined).catch(() => undefined);

  return NextResponse.json({ data: { user_id: target.id, username: target.username, display_name: target.display_name } }, { status: 201 });
}
