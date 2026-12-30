"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Community = {
  id: string; name: string; slug: string; description: string;
  created_by: string; created_at: string; membership_role: string | null;
};

export default function CommunitiesPage() {
  const router = useRouter();
  const [items, setItems] = useState<Community[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState("");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/communities", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Gagal memuat komunitas.");
    setItems(json.data ?? []);
  }, []);

  useEffect(() => {
    refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, [refresh]);

  const createCommunity = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setCreating(true); setError("");
    try {
      const response = await fetch("/api/communities", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error === "SLUG_ALREADY_USED" ? "Nama komunitas sudah dipakai." : json.message || "Gagal membuat komunitas.");
      router.push(`/communities/${json.data.slug}`);
    } catch (err) { setError(err instanceof Error ? err.message : "Terjadi kesalahan."); }
    finally { setCreating(false); }
  };

  const join = async (id: string) => {
    setJoining(id); setError("");
    try {
      const response = await fetch(`/api/communities/${id}/membership`, { method: "POST" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || "Gagal bergabung.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Terjadi kesalahan."); }
    finally { setJoining(""); }
  };

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="font-black">← NEXUS CHAT</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">PUBLIC COMMUNITIES</span>
        </header>
        <section className="brutal-card bg-[#FFE14A] p-6 sm:p-8">
          <p className="text-xs font-black tracking-[.2em]">FIND YOUR PEOPLE</p>
          <h1 className="mt-2 text-4xl font-black sm:text-5xl">Komunitas Publik</h1>
          <p className="mt-2 text-sm">Temukan komunitas, bergabung, dan ikut berbagi postingan.</p>
        </section>

        <form onSubmit={createCommunity} className="brutal-card mt-6 grid gap-3 bg-white p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="grid gap-2 text-sm font-black">Nama komunitas
            <input value={name} onChange={event => setName(event.target.value)} minLength={3} maxLength={60} required placeholder="Contoh: Gamer Nusantara" className="rounded-xl border-2 border-black px-3 py-3 font-semibold outline-none focus:ring-2 focus:ring-[#9747FF]" />
          </label>
          <label className="grid gap-2 text-sm font-black">Deskripsi
            <input value={description} onChange={event => setDescription(event.target.value)} maxLength={280} placeholder="Apa yang dibahas di sini?" className="rounded-xl border-2 border-black px-3 py-3 font-semibold outline-none focus:ring-2 focus:ring-[#9747FF]" />
          </label>
          <button disabled={creating} className="rounded-xl border-2 border-black bg-[#B8F34A] px-5 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717] disabled:opacity-50">{creating ? "Membuat..." : "Buat Komunitas"}</button>
        </form>

        {error && <p role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
        <div className="mt-7 flex items-center justify-between">
          <h2 className="text-2xl font-black">Jelajahi</h2>
          <button onClick={() => refresh().catch(err => setError(err.message))} className="rounded-lg border-2 border-black bg-white px-3 py-2 text-xs font-black">Refresh</button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(item => (
            <article key={item.id} className="brutal-card bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-12 place-items-center rounded-xl border-2 border-black bg-[#9747FF] text-2xl text-white">#</span>
                <span className="rounded-lg border-2 border-black bg-[#FFE14A] px-2 py-1 text-[10px] font-black">{item.membership_role ? item.membership_role.toUpperCase() : "PUBLIC"}</span>
              </div>
              <h3 className="mt-4 text-xl font-black">{item.name}</h3>
              <p className="mt-1 min-h-10 text-sm text-zinc-600">{item.description || "Komunitas publik NEXUS CHAT."}</p>
              <div className="mt-5 flex gap-2">
                {item.membership_role
                  ? <Link href={`/communities/${item.slug}`} className="flex-1 rounded-xl border-2 border-black bg-[#B8F34A] px-3 py-3 text-center text-xs font-black">Buka Komunitas</Link>
                  : <button disabled={Boolean(joining)} onClick={() => join(item.id)} className="flex-1 rounded-xl border-2 border-black bg-[#397BFF] px-3 py-3 text-xs font-black text-white disabled:opacity-50">{joining === item.id ? "Bergabung..." : "Gabung"}</button>}
                <Link href={`/communities/${item.slug}`} className="rounded-xl border-2 border-black bg-white px-3 py-3 text-xs font-black">Lihat</Link>
              </div>
            </article>
          ))}
          {!items.length && !loading && <p className="text-sm font-semibold">Belum ada komunitas. Buat komunitas pertama.</p>}
          {loading && <p className="text-sm font-semibold">Memuat komunitas...</p>}
        </div>
      </div>
    </main>
  );
}
