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

  let body: { conversation_id?: unknown; message_id?: unknown };
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: "INVALID_JSON" });
  }
  if (typeof body.conversation_id !== "string" || typeof body.message_id !== "string") {
    return reply(400, { error: "INVALID_INPUT" });
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: message, error: messageError } = await admin.from("nexus_messages")
    .select("id,conversation_id,sender_id,body,media_type")
    .eq("id", body.message_id)
    .eq("conversation_id", body.conversation_id)
    .maybeSingle();
  if (messageError || !message) return reply(404, { error: "MESSAGE_NOT_FOUND" });
  if (message.sender_id !== authData.user.id) return reply(403, { error: "MESSAGE_SENDER_MISMATCH" });

  const { data: members, error: membersError } = await admin.from("nexus_members")
    .select("user_id").eq("conversation_id", message.conversation_id);
  if (membersError) return reply(500, { error: "MEMBERS_READ_FAILED" });

  const memberIds = (members ?? []).map(item => item.user_id as string);
  if (!memberIds.includes(authData.user.id)) return reply(403, { error: "NOT_A_CONVERSATION_MEMBER" });
  const recipientIds = memberIds.filter(id => id !== authData.user.id);
  if (!recipientIds.length) return reply(200, { data: { notified: 0, sent: 0, skipped: true } });

  const messageText = typeof message.body === "string" ? message.body.trim() : "";
  const preview = messageText
    ? messageText.slice(0, 140)
    : message.media_type?.startsWith("image/") ? "Mengirim foto"
    : message.media_type?.startsWith("video/") ? "Mengirim video"
    : message.media_type?.startsWith("audio/") ? "Mengirim voice note"
    : "Mengirim lampiran";
  const { data: conversation } = await admin.from("nexus_conversations")
    .select("title,kind").eq("id", message.conversation_id).maybeSingle();
  const title = conversation?.kind === "direct" ? "Pesan baru di NEXUS CHAT" : (conversation?.title || "Pesan baru di grup");

  const inboxRows = recipientIds.map(userId => ({
    user_id: userId,
    title,
    body: preview,
    data: { type: "new_message", conversation_id: message.conversation_id, message_id: message.id }
  }));
  const { error: inboxError } = await admin.from("nexus_notifications").insert(inboxRows);
  if (inboxError) return reply(500, { error: "INBOX_NOTIFICATION_FAILED", message: inboxError.message });

  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT");
  if (!publicKey || !privateKey || !subject) {
    return reply(200, {
      data: { notified: recipientIds.length, sent: 0, push_configured: false }
    });
  }

  const { data: subscriptions, error: subscriptionsError } = await admin.from("nexus_push_subscriptions")
    .select("id,user_id,endpoint,p256dh,auth")
    .in("user_id", recipientIds);
  if (subscriptionsError) return reply(500, { error: "PUSH_SUBSCRIPTIONS_READ_FAILED" });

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
        { title, body: preview, url: "/chat?conversation_id=" + message.conversation_id },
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
