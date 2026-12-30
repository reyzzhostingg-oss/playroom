"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Notification = { id: string; title: string; body: string; data: Record<string, unknown>; read_at: string | null; created_at: string };

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/notifications", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Gagal memuat notifikasi.");
    setItems(json.data ?? []);
  }, []);

  useEffect(() => { refresh().catch(e => setError(e.message)); }, [refresh]);

  async function markRead(id?: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { all: true })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || "Tidak dapat memperbarui notifikasi.");
      setItems(current => current.map(item => (!id || item.id === id) ? { ...item, read_at: new Date().toISOString() } : item));
      setNotice("Notifikasi diperbarui.");
    } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  }

  function destination(item: Notification) {
    const data = item.data ?? {};
    if (data.type === "incoming_call" && typeof data.call_id === "string") {
      return `/calls/${data.call_id}`;
    }
    if (typeof data.conversation_id === "string") {
      return `/chat?conversation_id=${encodeURIComponent(data.conversation_id)}`;
    }
    return null;
  }

  const unread = items.filter(item => !item.read_at).length;
  return <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8"><div className="mx-auto max-w-4xl">
    <header className="mb-7 flex items-center justify-between"><Link href="/dashboard" className="font-black">← NEXUS CHAT</Link><span className="text-xs font-black tracking-widest text-[#9747FF]">INBOX</span></header>
    <section className="brutal-card bg-[#FFE14A] p-6"><p className="text-xs font-black tracking-[.2em]">YOUR UPDATES</p><div className="mt-2 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-black">Notifikasi</h1><p className="mt-1 text-sm">{unread} belum dibaca · {items.length} total</p></div><button onClick={() => markRead()} disabled={busy || unread === 0} className="brutal-button bg-white text-sm">Tandai semua dibaca</button></div></section>
    {error && <p role="alert" className="mt-4 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded-xl border-2 border-black bg-lime-100 p-3 text-sm font-bold">{notice}</p>}
    <section className="mt-6 space-y-3">{items.map(item => <article key={item.id} className={`brutal-card p-4 ${item.read_at ? "bg-white" : "bg-[#e9e0ff]"}`}><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><h2 className="font-black">{item.title}</h2>{!item.read_at && <span className="size-2 rounded-full bg-[#9747FF]" />}</div><p className="mt-1 text-sm text-zinc-700">{item.body}</p><time className="mt-2 block text-xs text-zinc-500">{new Date(item.created_at).toLocaleString("id-ID")}</time></div><div className="flex shrink-0 flex-col items-end gap-2">
            {!item.read_at && <button onClick={() => markRead(item.id)} disabled={busy} className="rounded-lg border-2 border-black bg-white px-3 py-2 text-xs font-black">Sudah dibaca</button>}
            {destination(item) && <Link href={destination(item)!} onClick={() => { if (!item.read_at) void markRead(item.id); }} className="rounded-lg border-2 border-black bg-[#B8F34A] px-3 py-2 text-xs font-black">Buka</Link>}
          </div></div></article>)}
      {!items.length && <div className="brutal-card bg-white p-10 text-center"><p className="text-4xl">🔔</p><h2 className="mt-3 text-xl font-black">Belum ada notifikasi</h2><p className="mt-1 text-sm text-zinc-500">Aktivitas baru akan muncul di sini.</p></div>}
    </section>
  </div></main>;
}
