import { createClient } from "npm:@supabase/supabase-js@2";
import { sendPushNotification } from "npm:@mmmike/web-push@1.5.1/send";

const corsHeaders = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
function reply(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply(405, { error: "METHOD_NOT_ALLOWED" });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return reply(503, { error: "PUSH_BACKEND_NOT_CONFIGURED" });

  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return reply(401, { error: "UNAUTHORIZED" });
  const accessToken = authorization.slice(7);
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: "Bearer " + accessToken } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(accessToken);
  if (authError || !authData.user) return reply(401, { error: "UNAUTHORIZED" });

  let body: { conversation_id?: unknown; message_id?: unknown; call_id?: unknown };
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: "INVALID_JSON" });
  }
  const hasMessage = typeof body.message_id === "string";
  const hasCall = typeof body.call_id === "string";
  if (hasMessage === hasCall || typeof body.conversation_id !== "string") {
    return reply(400, { error: "INVALID_INPUT" });
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  let conversationId = body.conversation_id as string;
  let actorId = "";
  let title = "Pesan baru di NEXUS CHAT";
  let preview = "Kamu menerima pesan baru.";
  let targetUrl = "/notifications";
  let recipientIds: string[] = [];

  if (hasMessage) {
    const { data: message, error } = await admin.from("nexus_messages")
      .select("id,conversation_id,sender_id,body,media_type")
      .eq("id", body.message_id as string)
      .eq("conversation_id", conversationId)
      .maybeSingle();
    if (error || !message) return reply(404, { error: "MESSAGE_NOT_FOUND" });
    actorId = message.sender_id;
    if (actorId !== authData.user.id) return reply(403, { error: "MESSAGE_SENDER_MISMATCH" });

    const { data: conversation } = await admin.from("nexus_conversations")
      .select("title,kind").eq("id", conversationId).maybeSingle();
    title = conversation?.kind === "direct" ? "Pesan baru di NEXUS CHAT" : (conversation?.title || "Pesan baru di grup");
    const bodyText = typeof message.body === "string" ? message.body.trim() : "";
    preview = bodyText
      ? bodyText.slice(0, 140)
      : message.media_type?.startsWith("image/") ? "Mengirim foto"
      : message.media_type?.startsWith("video/") ? "Mengirim video"
      : message.media_type?.startsWith("audio/") ? "Mengirim voice note"
      : "Mengirim lampiran";
    targetUrl = "/chat?conversation_id=" + conversationId;
  } else {
    const { data: call, error } = await admin.from("nexus_calls")
      .select("id,conversation_id,started_by,call_type,status")
      .eq("id", body.call_id as string)
      .eq("conversation_id", conversationId)
      .maybeSingle();
    if (error || !call) return reply(404, { error: "CALL_NOT_FOUND" });
    actorId = call.started_by;
    if (actorId !== authData.user.id) return reply(403, { error: "CALL_STARTER_MISMATCH" });
    if (call.status !== "ringing" && call.status !== "active") {
      return reply(409, { error: "CALL_NO_LONGER_ACTIVE" });
    }
    title = call.call_type === "video" ? "Panggilan video masuk" : "Panggilan suara masuk";
    preview = call.call_type === "video" ? "Temanmu mengundangmu ke panggilan video." : "Temanmu mengundangmu ke panggilan suara.";
    targetUrl = "/calls/" + call.id;
  }

  const { data: members, error: membersError } = await admin.from("nexus_members")
    .select("user_id").eq("conversation_id", conversationId);
  if (membersError) return reply(500, { error: "MEMBERS_READ_FAILED" });
  const memberIds = (members ?? []).map(item => item.user_id as string);
  if (!memberIds.includes(actorId) || actorId !== authData.user.id) {
    return reply(403, { error: "NOT_A_CONVERSATION_MEMBER" });
  }
  recipientIds = memberIds.filter(id => id !== authData.user.id);
  if (!recipientIds.length) return reply(200, { data: { notified: 0, sent: 0, skipped: true } });

  if (hasMessage) {
    const inboxRows = recipientIds.map(userId => ({
      user_id: userId,
      title,
      body: preview,
      data: { type: "new_message", conversation_id: conversationId, message_id: body.message_id }
    }));
    const { error: inboxError } = await admin.from("nexus_notifications").insert(inboxRows);
    if (inboxError) return reply(500, { error: "INBOX_NOTIFICATION_FAILED", message: inboxError.message });
  }

  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT");
  if (!publicKey || !privateKey || !subject) {
    return reply(200, { data: { notified: recipientIds.length, sent: 0, push_configured: false } });
  }

  const { data: subscriptions, error: subscriptionError } = await admin.from("nexus_push_subscriptions")
    .select("id,user_id,endpoint,p256dh,auth")
    .in("user_id", recipientIds);
  if (subscriptionError) return reply(500, { error: "PUSH_SUBSCRIPTIONS_READ_FAILED" });

  let sent = 0;
  let failed = 0;
  const expiredIds: string[] = [];
  for (const item of subscriptions ?? []) {
    const subscription = {
      endpoint: item.endpoint,
      keys: { p256dh: item.p256dh, auth: item.auth }
    };
    try {
      const delivered = await sendPushNotification(
        subscription,
        { title, body: preview, url: targetUrl },
        { publicKey, privateKey, subject }
      );
      if (delivered) sent += 1;
      else expiredIds.push(item.id);
    } catch (error) {
      const statusCode = typeof error === "object" && error !== null && "statusCode" in error
        ? Number((error as { statusCode: unknown }).statusCode) : 0;
      if (statusCode === 404 || statusCode === 410) expiredIds.push(item.id);
      else failed += 1;
    }
  }

  if (expiredIds.length) {
    await admin.from("nexus_push_subscriptions").delete().in("id", expiredIds);
  }
  return reply(200, {
    data: { notified: recipientIds.length, sent, failed, removed_expired: expiredIds.length, push_configured: true }
  });
});
