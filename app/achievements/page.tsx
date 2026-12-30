"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Achievement = {
  achievement_key: string;
  title: string;
  description: string;
  icon: string;
  requirement_type: "messages" | "stories" | "xp";
  requirement_value: number;
  reward_xp: number;
  unlocked_at: string | null;
};

export default function AchievementsPage() {
  const [items, setItems] = useState<Achievement[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setError("");
    const response = await fetch("/api/achievements", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Gagal memuat badge.");
    setItems(json.data ?? []);
  }, []);

  useEffect(() => {
    refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, [refresh]);

  const requirement = (item: Achievement) => {
    if (item.requirement_type === "messages") return `Syarat: ${item.requirement_value} pesan`;
    if (item.requirement_type === "stories") return `Syarat: ${item.requirement_value} Story`;
    return `Syarat: ${item.requirement_value} XP`;
  };

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="font-black">← NEXUS CHAT</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">BADGE COLLECTION</span>
        </header>
        <section className="brutal-card bg-[#FFE14A] p-6 sm:p-8">
          <p className="text-xs font-black tracking-[.2em]">ACHIEVEMENTS</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-4xl font-black sm:text-5xl">Koleksi Badge</h1>
              <p className="mt-2 text-sm">Badge terbuka otomatis dari aktivitas akunmu.</p>
            </div>
            <div className="rounded-xl border-2 border-black bg-white px-4 py-2 text-sm font-black">
              {items.filter(item => item.unlocked_at).length} / {items.length} terbuka
            </div>
          </div>
        </section>

        {error && <p role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(item => {
            const unlocked = Boolean(item.unlocked_at);
            return (
              <article key={item.achievement_key} className={`brutal-card p-5 ${unlocked ? "bg-[#B8F34A]" : "bg-white opacity-75"}`}>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-4xl" aria-hidden="true">{item.icon}</span>
                  <span className="rounded-lg border-2 border-black bg-white px-2 py-1 text-[10px] font-black">
                    {unlocked ? "TERBUKA" : "TERKUNCI"}
                  </span>
                </div>
                <h2 className="mt-5 text-xl font-black">{item.title}</h2>
                <p className="mt-1 text-sm">{item.description}</p>
                <p className="mt-4 text-xs font-bold">{requirement(item)}</p>
                <p className="mt-2 text-sm font-black text-[#9747FF]">Hadiah +{item.reward_xp} XP</p>
                {unlocked && item.unlocked_at && <p className="mt-2 text-[11px] font-semibold text-zinc-700">Terbuka {new Date(item.unlocked_at).toLocaleDateString("id-ID")}</p>}
              </article>
            );
          })}
          {!items.length && !loading && <p className="text-sm font-semibold">Belum ada data badge.</p>}
        </div>
        {loading && <p className="mt-5 text-sm font-semibold">Memuat badge...</p>}
        <button onClick={() => refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))} className="mt-6 rounded-xl border-2 border-black bg-white px-4 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717]">Refresh Badge</button>
      </div>
    </main>
  );
}
