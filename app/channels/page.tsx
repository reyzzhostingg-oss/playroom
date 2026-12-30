"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Channel = {
  id: string;
  title: string | null;
  description: string | null;
  created_by: string;
  created_at: string;
  membership_role: string | null;
  is_owner: boolean;
};

export default function ChannelsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Channel[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    const response = await fetch("/api/channels", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || "Gagal memuat channel.");
    setItems(json.data ?? []);
  }, []);

  useEffect(() => {
    refresh().catch(err => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, [refresh]);

  async function createChannel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create"); setError(""); setNotice("");
    try {
      const response = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", title, description })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Channel gagal dibuat.");
      setTitle(""); setDescription("");
      router.push(`/chat?conversation_id=${json.data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Channel gagal dibuat.");
    } finally {
      setBusy("");
    }
  }

  async function join(channel: Channel) {
    setBusy(channel.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", channel_id: channel.id })
      });
      const json = await response.json();
      if (!response.ok && json.error !== "ALREADY_MEMBER") throw new Error(json.message || json.error || "Gagal bergabung.");
      await refresh();
      setNotice(`Kamu bergabung ke ${channel.title || "channel"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal bergabung.");
    } finally {
      setBusy("");
    }
  }

  async function leave(channel: Channel) {
    setBusy(channel.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/channels", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel_id: channel.id })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Tidak dapat keluar dari channel.");
      await refresh();
      setNotice(`Kamu keluar dari ${channel.title || "channel"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tidak dapat keluar dari channel.");
    } finally {
      setBusy("");
    }
  }

  const filtered = items.filter(item => {
    const value = `${item.title || ""} ${item.description || ""}`.toLowerCase();
    return value.includes(search.trim().toLowerCase());
  });

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="font-black">← NEXUS CHAT</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">PUBLIC CHANNELS</span>
        </header>

        <section className="brutal-card bg-[#397BFF] p-6 text-white sm:p-8">
          <p className="text-xs font-black tracking-[.2em]">FOLLOW THE CONVERSATION</p>
          <h1 className="mt-2 text-4xl font-black sm:text-5xl">Channels</h1>
          <p className="mt-2 text-sm">Temukan topik yang kamu suka, ikuti channel, dan ngobrol bersama komunitas.</p>
        </section>

        <form onSubmit={createChannel} className="brutal-card mt-6 grid gap-3 bg-white p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="grid gap-2 text-sm font-black">Nama channel
            <input value={title} onChange={event => setTitle(event.target.value)} minLength={3} maxLength={80} required
              placeholder="Contoh: Info Game Indonesia" className="field" />
          </label>
          <label className="grid gap-2 text-sm font-black">Deskripsi
            <input value={description} onChange={event => setDescription(event.target.value)} maxLength={280}
              placeholder="Topik channel..." className="field" />
          </label>
          <button disabled={busy !== ""} className="rounded-xl border-2 border-black bg-[#FFE14A] px-5 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717] disabled:opacity-50">
            {busy === "create" ? "Membuat..." : "Buat Channel"}
          </button>
        </form>

        {error && <p role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
        {notice && <p role="status" className="mt-5 rounded-xl border-2 border-black bg-[#B8F34A] p-3 text-sm font-bold">{notice}</p>}

        <div className="mt-7 flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-2xl font-black">Jelajahi Channel</h2><p className="mt-1 text-xs text-zinc-500">{filtered.length} channel ditemukan</p></div>
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Cari channel..." className="field max-w-xs" />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((channel,index) => (
            <article key={channel.id} className={`brutal-card p-5 ${index % 3 === 0 ? "bg-[#FFE14A]" : index % 3 === 1 ? "bg-white" : "bg-[#B8F34A]"}`}>
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-12 place-items-center rounded-xl border-2 border-black bg-[#9747FF] text-2xl font-black text-white">#</span>
                <span className="rounded-lg border-2 border-black bg-white px-2 py-1 text-[10px] font-black">{channel.membership_role ? channel.membership_role.toUpperCase() : "PUBLIC"}</span>
              </div>
              <h3 className="mt-4 text-xl font-black">{channel.title || "Channel NEXUS"}</h3>
              <p className="mt-1 min-h-10 text-sm text-zinc-700">{channel.description || "Channel publik NEXUS CHAT."}</p>
              <p className="mt-4 text-[10px] font-bold text-zinc-600">Dibuat {new Date(channel.created_at).toLocaleDateString("id-ID")}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {channel.membership_role
                  ? <button onClick={() => router.push(`/chat?conversation_id=${channel.id}`)} className="flex-1 rounded-xl border-2 border-black bg-[#397BFF] px-3 py-3 text-xs font-black text-white">Buka Channel</button>
                  : <button onClick={() => join(channel)} disabled={busy !== ""} className="flex-1 rounded-xl border-2 border-black bg-white px-3 py-3 text-xs font-black disabled:opacity-50">{busy === channel.id ? "Bergabung..." : "Gabung"}</button>}
                {channel.membership_role && !channel.is_owner && (
                  <button onClick={() => leave(channel)} disabled={busy !== ""} className="rounded-xl border-2 border-black bg-white px-3 py-3 text-xs font-black disabled:opacity-50">Keluar</button>
                )}
              </div>
            </article>
          ))}
          {!filtered.length && !loading && <p className="text-sm font-semibold">Belum ada channel yang cocok. Buat channel pertama.</p>}
          {loading && <p className="text-sm font-semibold">Memuat channel...</p>}
        </div>
      </div>
    </main>
  );
}
