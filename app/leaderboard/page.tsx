"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Entry = {
  rank: number;
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  xp: number;
  level: number;
};

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/leaderboard", { cache: "no-store" })
      .then(async response => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.message || "Gagal memuat leaderboard.");
        return json.data;
      })
      .then(data => {
        if (!active) return;
        setEntries(data.entries ?? []);
        setCurrentUserId(data.current_user_id ?? "");
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const mine = entries.find(entry => entry.user_id === currentUserId);

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="font-black">← NEXUS CHAT</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">LEADERBOARD</span>
        </header>
        <section className="brutal-card bg-[#FFE14A] p-6 sm:p-8">
          <p className="text-xs font-black tracking-[.2em]">NEXUS XP RANKING</p>
          <h1 className="mt-2 text-4xl font-black sm:text-5xl">Papan Peringkat</h1>
          <p className="mt-2 text-sm">Peringkat berdasarkan total XP akun.</p>
          {mine && <p className="mt-4 inline-flex rounded-lg border-2 border-black bg-white px-3 py-2 text-sm font-black">Peringkatmu #{mine.rank} · Level {mine.level} · {mine.xp.toLocaleString("id-ID")} XP</p>}
        </section>
        {error && <p role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
        <section className="mt-6 space-y-3">
          {entries.map(entry => {
            const own = entry.user_id === currentUserId;
            return (
              <article key={entry.user_id} className={`brutal-card flex items-center gap-3 p-4 sm:gap-5 ${own ? "bg-[#B8F34A]" : "bg-white"}`}>
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-black bg-[#FFE14A] text-lg font-black">#{entry.rank}</div>
                {entry.avatar_url ? (
                  // Remote avatar URLs are user profile data; the browser renders the image.
                  <img src={entry.avatar_url} alt="" className="h-12 w-12 rounded-full border-2 border-black object-cover" />
                ) : (
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-black bg-[#9747FF] font-black text-white">{(entry.display_name || entry.username).slice(0, 1).toUpperCase()}</div>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-black">{entry.display_name || entry.username}{own ? " · Kamu" : ""}</h2>
                  <p className="truncate text-xs text-zinc-600">@{entry.username}</p>
                </div>
                <div className="text-right">
                  <p className="font-black">{entry.xp.toLocaleString("id-ID")} XP</p>
                  <p className="text-xs font-bold text-[#9747FF]">LEVEL {entry.level}</p>
                </div>
              </article>
            );
          })}
          {!entries.length && !loading && !error && <p className="rounded-xl border-2 border-black bg-white p-5 text-sm font-semibold">Belum ada data peringkat.</p>}
          {loading && <p className="text-sm font-semibold">Memuat peringkat...</p>}
        </section>
      </div>
    </main>
  );
}
