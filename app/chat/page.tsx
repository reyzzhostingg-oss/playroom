"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
type Chat = { role: string; joined_at: string; nexus_conversations: { id: string; kind: string; title: string | null; description: string | null; created_at: string } | null };
type Message = { id: string; sender_id: string; body: string; created_at: string };
export default function ChatPage() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [active, setActive] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const loadChats = useCallback(async () => {
    const response = await fetch("/api/chats", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Tidak dapat memuat chat.");
    setChats(json.data ?? []);
    if (!active && json.data?.[0]?.nexus_conversations?.id) setActive(json.data[0].nexus_conversations.id);
  }, [active]);
  const loadMessages = useCallback(async (chatId: string) => {
    if (!chatId) return;
    const response = await fetch(`/api/chats/${chatId}/messages`, { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Tidak dapat memuat pesan.");
    setMessages(json.data ?? []);
  }, []);
  useEffect(() => { loadChats().catch(e => setError(e.message)); }, [loadChats]);
  useEffect(() => {
    if (!active) return;
    loadMessages(active).catch(e => setError(e.message));
    const supabase = createClient();
    const channel = supabase.channel(`chat:${active}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "nexus_messages", filter: `conversation_id=eq.${active}` }, payload => {
      const row = payload.new as Message;
      setMessages(current => current.some(item => item.id === row.id) ? current : [...current, row]);
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [active, loadMessages]);
  async function createChat(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/chats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, kind: "group" }) });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || "Gagal membuat ruang.");
      setTitle(""); await loadChats(); setActive(json.data.id);
    } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  }
  async function sendMessage(event: React.FormEvent) {
    event.preventDefault(); if (!active || !body.trim()) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/chats/${active}/messages`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || "Pesan gagal dikirim.");
      setMessages(current => current.some(item => item.id === json.data.id) ? current : [...current, json.data]);
      setBody("");
    } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-[#f7f7f4] p-4 sm:p-8"><div className="mx-auto max-w-6xl">
    <header className="mb-6 flex items-center justify-between"><Link href="/dashboard" className="font-black">← NEXUS CHAT</Link><span className="text-xs font-black tracking-widest text-[#9747FF]">REALTIME MESSAGING</span></header>
    <div className="grid min-h-[70vh] gap-5 md:grid-cols-[280px_1fr]">
      <aside className="brutal-card bg-white p-4"><h1 className="text-xl font-black">Ruang chat</h1>
        <form onSubmit={createChat} className="my-4 flex gap-2"><input className="field min-w-0" value={title} onChange={e => setTitle(e.target.value)} placeholder="Nama grup" required maxLength={80}/><button className="brutal-button bg-[#FFE14A] px-3" disabled={busy}>+</button></form>
        <div className="space-y-2">{chats.map(chat => chat.nexus_conversations && <button key={chat.nexus_conversations.id} onClick={() => setActive(chat.nexus_conversations!.id)} className={`w-full rounded-xl border-2 border-black p-3 text-left text-sm font-bold ${active === chat.nexus_conversations.id ? "bg-[#B8F34A]" : "bg-white"}`}>{chat.nexus_conversations.title || "Percakapan"}</button>)}</div>
      </aside>
      <section className="brutal-card flex min-h-[65vh] flex-col bg-white p-4"><div className="border-b-2 border-black pb-3 font-black">Pesan</div>
        <div className="flex-1 space-y-3 overflow-y-auto py-4">{messages.map(message => <article key={message.id} className="max-w-[85%] rounded-2xl border-2 border-black bg-[#f0e9ff] p-3"><p className="whitespace-pre-wrap break-words text-sm">{message.body}</p><time className="mt-1 block text-[10px] text-zinc-500">{new Date(message.created_at).toLocaleString("id-ID")}</time></article>)}{!messages.length && <p className="py-12 text-center text-sm text-zinc-500">Belum ada pesan. Mulai percakapan.</p>}</div>
        {error && <p role="alert" className="mb-3 rounded-lg bg-pink-100 p-2 text-sm">{error}</p>}
        <form onSubmit={sendMessage} className="flex gap-2"><input className="field min-w-0" value={body} onChange={e => setBody(e.target.value)} placeholder="Tulis pesan..." maxLength={4000}/><button className="brutal-button bg-[#9747FF] text-white" disabled={busy || !body.trim() || !active}>Kirim ↗</button></form>
      </section>
    </div>
  </div></main>;
}
