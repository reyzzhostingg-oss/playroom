import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ message: z.string().trim().min(1).max(2000) }).strict();
type ProviderResponse = {
  output?: Array<{ content?: Array<{ type?: string; text?: string; refusal?: string }> }>;
};

const AI_INSTRUCTIONS = [
  "Kamu adalah Nexus AI, asisten ramah di aplikasi NEXUS CHAT.",
  "Jawab dalam bahasa yang digunakan pengguna, jelas, ringkas, dan sesuai usia remaja.",
  "Jangan memberikan petunjuk untuk aktivitas berbahaya, senjata, zat berbahaya, perjudian, atau konten seksual.",
  "Jangan memberikan detail atau arahan terkait bunuh diri atau melukai diri sendiri; arahkan pengguna untuk berbicara dengan orang dewasa tepercaya dan mencari bantuan segera bila ada bahaya.",
  "Untuk topik kesehatan, keselamatan, atau masalah serius, berikan informasi umum dan anjurkan pengguna berbicara dengan orang dewasa tepercaya atau profesional yang sesuai.",
  "Jangan mengaku sebagai manusia, jangan meminta kata sandi, kode OTP, atau data rahasia."
].join(" ");

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_THREAD_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data: thread } = await supabase.from("nexus_ai_threads").select("id")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!thread) return NextResponse.json({ error: "THREAD_NOT_FOUND" }, { status: 404 });
  const { data, error } = await supabase.from("nexus_ai_messages")
    .select("id,role,content,created_at").eq("thread_id", id)
    .order("created_at", { ascending: true }).limit(100);
  if (error) return NextResponse.json({ error: "AI_MESSAGES_READ_FAILED", message: error.message }, { status: 500 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_THREAD_ID" }, { status: 400 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: thread } = await supabase.from("nexus_ai_threads").select("id")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!thread) return NextResponse.json({ error: "THREAD_NOT_FOUND" }, { status: 404 });
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "AI_NOT_CONFIGURED", message: "Nexus AI belum dikonfigurasi oleh pemilik aplikasi." }, { status: 503 });

  const minuteAgo = new Date(Date.now() - 60_000).toISOString();
  const { count } = await supabase.from("nexus_ai_messages").select("id", { count: "exact", head: true })
    .eq("user_id", user.id).eq("role", "user").gt("created_at", minuteAgo);
  if ((count ?? 0) >= 12) return NextResponse.json({ error: "RATE_LIMITED", message: "Terlalu banyak pesan dalam satu menit. Coba lagi sebentar." }, { status: 429 });

  const { data: history, error: historyError } = await supabase.from("nexus_ai_messages")
    .select("role,content").eq("thread_id", id).order("created_at", { ascending: false }).limit(20);
  if (historyError) return NextResponse.json({ error: "AI_HISTORY_READ_FAILED" }, { status: 500 });

  const { data: userMessage, error: userInsertError } = await supabase.from("nexus_ai_messages")
    .insert({ thread_id: id, user_id: user.id, role: "user", content: parsed.data.message })
    .select("id,role,content,created_at").single();
  if (userInsertError) return NextResponse.json({ error: "AI_MESSAGE_SAVE_FAILED", message: userInsertError.message }, { status: 400 });
  await supabase.from("nexus_ai_threads").update({ title: parsed.data.message.slice(0, 80) })
    .eq("id", id).eq("user_id", user.id).eq("title", "Percakapan baru");

  const input = [
    ...(history ?? []).reverse().map(item => ({ role: item.role as "user" | "assistant", content: item.content })),
    { role: "user" as const, content: parsed.data.message }
  ];

  let providerResponse: Response;
  try {
    providerResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6.2-sol",
        reasoning: { effort: "medium" },
        instructions: AI_INSTRUCTIONS,
        input,
        max_output_tokens: 700,
        store: false
      }),
      signal: AbortSignal.timeout(45_000)
    });
  } catch {
    return NextResponse.json({ error: "AI_PROVIDER_UNAVAILABLE", message: "Nexus AI tidak dapat terhubung. Pesanmu sudah tersimpan; coba kirim lagi." }, { status: 502 });
  }

  if (!providerResponse.ok) {
    return NextResponse.json({ error: "AI_PROVIDER_ERROR", message: "Layanan AI menolak permintaan. Periksa konfigurasi API di server." }, { status: 502 });
  }

  const providerData = await providerResponse.json() as ProviderResponse;
  const answer = (providerData.output ?? [])
    .flatMap(item => item.content ?? [])
    .filter(item => item.type === "output_text" && typeof item.text === "string")
    .map(item => item.text ?? "")
    .join("\n").trim();
  if (!answer) return NextResponse.json({ error: "AI_EMPTY_RESPONSE", message: "AI tidak mengirim jawaban. Coba lagi." }, { status: 502 });

  const { data: assistantMessage, error: assistantInsertError } = await supabase.from("nexus_ai_messages")
    .insert({ thread_id: id, user_id: user.id, role: "assistant", content: answer })
    .select("id,role,content,created_at").single();
  if (assistantInsertError) return NextResponse.json({ error: "AI_REPLY_SAVE_FAILED", message: assistantInsertError.message }, { status: 500 });

  return NextResponse.json({ data: { user: userMessage, assistant: assistantMessage } });
}
