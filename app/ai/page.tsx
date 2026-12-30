"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Thread = { id: string; title: string; created_at: string; updated_at: string };
type Message = { id: string; role: "user" | "assistant"; content: string; created_at: string };

export default function NexusAiPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadThreads = useCallback(async () => {
    const response = await fetch("/api/ai/threads", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Gagal memuat riwayat Nexus AI.");
    setThreads(json.data ?? []);
    return (json.data ?? []) as Thread[];
  }, []);

  const loadMessages = useCallback(async (id: string) => {
    if (!id) { setMessages([]); return; }
    const response = await fetch(`/api/ai/threads/${id}/messages`, { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || "Gagal memuat pesan AI.");
    setMessages(json.data ?? []);
  }, []);

  useEffect(() => {
    loadThreads().then(items => {
      if (items[0]?.id) setActiveId(items[0].id);
    }).catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, [loadThreads]);

  useEffect(() => {
    if (activeId) loadMessages(activeId).catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."));
    else setMessages([]);
  }, [activeId, loadMessages]);

  const newThread = async () => {
    setError("");
    const response = await fetch("/api/ai/threads", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Percakapan baru" })
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Gagal membuat percakapan.");
    const thread = json.data as Thread;
    setThreads(current => [thread, ...current]);
    setActiveId(thread.id);
    setMessages([]);
  };

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setSending(true); setError("");
    try {
      let threadId = activeId;
      if (!threadId) {
        const response = await fetch("/api/ai/threads", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: text.slice(0, 60) })
        });
        const json = await response.json();
        if (!response.ok) throw new Error(json.message || "Gagal membuat percakapan.");
        threadId = json.data.id as string;
        setActiveId(threadId);
        setThreads(current => [json.data as Thread, ...current]);
      }

      const response = await fetch(`/api/ai/threads/${threadId}/messages`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text })
      });
      const json = await response.json();
      if (!response.ok) {
        const message = json.error === "AI_NOT_CONFIGURED"
          ? "Nexus AI belum diaktifkan. Pemilik aplikasi perlu memasang OPENAI_API_KEY di environment server."
          : json.message || "Nexus AI tidak dapat menjawab sekarang.";
        throw new Error(message);
      }
      setMessages(current => [...current, json.data.user, json.data.assistant]);
      setInput("");
      await loadThreads();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-4 sm:p-7">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] max-w-6xl gap-5 md:grid-cols-[260px_1fr]">
        <aside className="brutal-card flex flex-col bg-white p-4">
          <header className="mb-4 flex items-center justify-between gap-2">
            <Link href="/dashboard" className="font-black">← NEXUS</Link>
            <span className="text-[10px] font-black tracking-widest text-[#9747FF]">AI</span>
          </header>
          <button onClick={() => newThread().catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))} className="rounded-xl border-2 border-black bg-[#FFE14A] px-4 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717]">＋ Percakapan Baru</button>
          <h2 className="mb-2 mt-6 text-xs font-black tracking-widest text-zinc-500">RIWAYAT</h2>
          <div className="flex-1 space-y-2 overflow-y-auto">
            {threads.map(thread => (
              <button key={thread.id} onClick={() => setActiveId(thread.id)} className={`w-full rounded-xl border-2 border-black p-3 text-left text-sm font-bold ${activeId === thread.id ? "bg-[#B8F34A]" : "bg-white"}`}>
                <span className="block truncate">{thread.title}</span>
                <span className="mt-1 block text-[10px] font-medium text-zinc-500">{new Date(thread.updated_at).toLocaleDateString("id-ID")}</span>
              </button>
            ))}
            {!threads.length && !loading && <p className="py-3 text-xs text-zinc-500">Belum ada percakapan.</p>}
          </div>
        </aside>

        <section className="brutal-card flex min-h-[75vh] flex-col bg-white p-4 sm:p-6">
          <header className="flex items-center justify-between gap-3 border-b-2 border-black pb-4">
            <div>
              <p className="text-[10px] font-black tracking-[.2em] text-[#9747FF]">NEXUS AI ASSISTANT</p>
              <h1 className="mt-1 text-2xl font-black">Asisten Pintar</h1>
            </div>
            <span className="rounded-lg border-2 border-black bg-[#B8F34A] px-3 py-2 text-[10px] font-black">BETA</span>
          </header>
          <div className="flex-1 space-y-4 overflow-y-auto py-5">
            {!messages.length && (
              <div className="mx-auto max-w-lg py-12 text-center">
                <span className="text-5xl">✦</span>
                <h2 className="mt-4 text-2xl font-black">Halo! Ada yang bisa dibantu?</h2>
                <p className="mt-2 text-sm text-zinc-600">Tanyakan ide, pelajaran, rencana, atau hal yang ingin kamu pahami.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {["Bantu jelaskan materi sekolah", "Buat ide nama komunitas", "Bantu susun jadwal belajar"].map(item => (
                    <button key={item} onClick={() => setInput(item)} className="rounded-full border-2 border-black bg-[#f7f7f4] px-3 py-2 text-xs font-bold">{item}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map(message => (
              <article key={message.id} className={`max-w-[92%] rounded-2xl border-2 border-black p-4 sm:max-w-[80%] ${message.role === "user" ? "ml-auto bg-[#FFE14A]" : "mr-auto bg-[#f0e9ff]"}`}>
                <p className="mb-2 text-[10px] font-black tracking-widest">{message.role === "user" ? "KAMU" : "NEXUS AI"}</p>
                <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.content}</p>
                <time className="mt-2 block text-right text-[10px] text-zinc-500">{new Date(message.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</time>
              </article>
            ))}
            {sending && <div className="mr-auto rounded-2xl border-2 border-black bg-[#f0e9ff] px-4 py-3 text-sm font-bold">Nexus AI sedang berpikir...</div>}
          </div>
          {error && <p role="alert" className="mb-3 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
          <form onSubmit={send} className="border-t-2 border-black pt-4">
            <div className="flex items-end gap-2">
              <textarea value={input} onChange={event => setInput(event.target.value)} maxLength={2000} rows={2} placeholder="Tulis pesan untuk Nexus AI..." className="min-h-14 flex-1 resize-y rounded-xl border-2 border-black p-3 text-sm outline-none focus:ring-2 focus:ring-[#9747FF]" />
              <button disabled={sending || !input.trim()} className="rounded-xl border-2 border-black bg-[#9747FF] px-5 py-4 text-sm font-black text-white shadow-[3px_3px_0_0_#171717] disabled:opacity-40">Kirim ↑</button>
            </div>
            <p className="mt-2 text-[10px] text-zinc-500">Jangan kirim kata sandi, kode OTP, atau informasi pribadi yang rahasia.</p>
          </form>
        </section>
      </div>
    </main>
  );
}
