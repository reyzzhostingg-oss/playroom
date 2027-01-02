import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const BASE_URL = "https://pgrouter.web.id/v1";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("PGROUTER_API_KEY");
  if (!apiKey) return json({ error: "AI provider key is not configured on the server" }, 503);

  try {
    const body = await req.json();
    const action = body?.action;
    if (action === "models") {
      const upstream = await fetch(`${BASE_URL}/models`, {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      });
      const payload = await upstream.json();
      if (!upstream.ok) return json({ error: "Model catalog request failed", details: payload }, upstream.status);
      return json({ models: Array.isArray(payload?.data) ? payload.data : [] });
    }

    if (action === "chat") {
      const model = typeof body?.model === "string" ? body.model : "";
      const messages = body?.messages;
      if (!model || !Array.isArray(messages) || messages.length < 1 || messages.length > 40) {
        return json({ error: "Invalid model or message list" }, 400);
      }
      const safeMessages = messages.map((message: Record<string, unknown>) => ({
        role: message.role === "assistant" ? "assistant" : "user",
        content: String(message.content ?? "").slice(0, 20000),
      }));
      const upstream = await fetch(`${BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model, messages: safeMessages, temperature: 0.7 }),
      });
      const payload = await upstream.json();
      if (!upstream.ok) return json({ error: "AI request failed", details: payload }, upstream.status);
      const content = payload?.choices?.[0]?.message?.content;
      if (typeof content !== "string") return json({ error: "Provider returned no text" }, 502);
      return json({ content });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (_error) {
    return json({ error: "Invalid request or provider response" }, 400);
  }
});
