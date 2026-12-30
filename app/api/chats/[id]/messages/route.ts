import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const mediaTypes = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif",
  "video/mp4", "video/webm",
  "audio/mpeg", "audio/mp4", "audio/ogg", "audio/webm", "audio/wav",
  "application/pdf", "text/plain"
]);
const messageSchema = z.object({
  body: z.string().trim().max(4000).optional().default(""),
  reply_to: z.string().uuid().optional(),
  media_url: z.string().min(1).max(500).optional(),
  media_name: z.string().trim().min(1).max(180).optional(),
  media_type: z.string().min(1).max(100).optional()
}).strict().superRefine((value, ctx) => {
  if (!value.body && !value.media_url) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Pesan harus berisi teks atau media." });
  }
  if (value.media_url && (!value.media_name || !value.media_type)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Metadata media belum lengkap." });
  }
  if (value.media_type && !mediaTypes.has(value.media_type)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Jenis media tidak diizinkan." });
  }
});

async function withSignedMedia(supabase: Awaited<ReturnType<typeof createClient>>, message: {
  id: string; conversation_id: string; sender_id: string; body: string | null;
  reply_to: string | null; created_at: string; media_url: string | null;
  media_name: string | null; media_type: string | null; is_automated: boolean;
}) {
  if (!message.media_url) return message;
  const { data, error } = await supabase.storage.from("chat-media").createSignedUrl(message.media_url, 60 * 60);
  return { ...message, media_url: error ? null : data?.signedUrl ?? null };
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const previewOnly = new URL(request.url).searchParams.get("preview") === "1";
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.from("nexus_messages")
    .select("id,conversation_id,sender_id,body,reply_to,created_at,media_url,media_name,media_type,is_automated")
    .eq("conversation_id", id).order("created_at", { ascending: !previewOnly }).limit(previewOnly ? 1 : 100);
  if (error) return NextResponse.json({ error: "MESSAGE_READ_FAILED", message: error.message }, { status: 403 });

  const messageIds = (data ?? []).map(message => message.id);
  const { data: reactionRows, error: reactionError } = messageIds.length
    ? await supabase.from("nexus_message_reactions").select("message_id,user_id,emoji").in("message_id", messageIds)
    : { data: [], error: null };
  if (reactionError) {
    return NextResponse.json({ error: "REACTION_READ_FAILED", message: reactionError.message }, { status: 403 });
  }

  const reactionsByMessage = new Map<string, Map<string, { count: number; reacted_by_me: boolean }>>();
  for (const reaction of reactionRows ?? []) {
    if (!reactionsByMessage.has(reaction.message_id)) reactionsByMessage.set(reaction.message_id, new Map());
    const grouped = reactionsByMessage.get(reaction.message_id)!;
    const current = grouped.get(reaction.emoji) ?? { count: 0, reacted_by_me: false };
    current.count += 1;
    if (reaction.user_id === user.id) current.reacted_by_me = true;
    grouped.set(reaction.emoji, current);
  }

  const rows = await Promise.all((data ?? []).map(async message => {
    const signed = await withSignedMedia(supabase, message);
    const grouped = reactionsByMessage.get(message.id);
    return {
      ...signed,
      reactions: grouped
        ? [...grouped.entries()].map(([emoji, value]) => ({ emoji, ...value }))
        : []
    };
  }));
  return NextResponse.json({ data: rows });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_CONVERSATION_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = messageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  }
  if (parsed.data.reply_to) {
    const { data: parent, error: parentError } = await supabase.from("nexus_messages")
      .select("id").eq("id", parsed.data.reply_to).eq("conversation_id", id).maybeSingle();
    if (parentError) return NextResponse.json({ error: "REPLY_TARGET_READ_FAILED" }, { status: 403 });
    if (!parent) return NextResponse.json({ error: "REPLY_TARGET_NOT_IN_CONVERSATION" }, { status: 400 });
  }

  const mediaPath = parsed.data.media_url;
  if (mediaPath) {
    if (!mediaPath.startsWith(`${id}/${user.id}/`)) {
      return NextResponse.json({ error: "MEDIA_PATH_NOT_OWNED" }, { status: 403 });
    }
    const { error: mediaError } = await supabase.storage.from("chat-media").createSignedUrl(mediaPath, 60);
    if (mediaError) {
      return NextResponse.json({ error: "MEDIA_NOT_FOUND_OR_NOT_ACCESSIBLE" }, { status: 400 });
    }
  }

  const { data, error } = await supabase.from("nexus_messages").insert({
    conversation_id: id,
    sender_id: user.id,
    body: parsed.data.body || null,
    reply_to: parsed.data.reply_to,
    media_url: mediaPath ?? null,
    media_name: parsed.data.media_name ?? null,
    media_type: parsed.data.media_type ?? null
  }).select("id,conversation_id,sender_id,body,reply_to,created_at,media_url,media_name,media_type,is_automated").single();

  if (error) {
    if (mediaPath) await supabase.storage.from("chat-media").remove([mediaPath]);
    return NextResponse.json({ error: "MESSAGE_SEND_FAILED", message: error.message }, { status: 403 });
  }

  try {
    await supabase.functions.invoke("nexus-push-send", {
      body: { conversation_id: id, message_id: data.id }
    });
  } catch {
    // Push delivery is best-effort; sending the chat message must not fail.
  }

  const message = await withSignedMedia(supabase, data);
  return NextResponse.json({ data: message }, { status: 201 });
}
