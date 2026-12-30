"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Mission = {
  mission_key: string;
  title: string;
  description: string;
  goal: number;
  reward_xp: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  mission_date: string;
};

export default function MissionsPage() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    const response = await fetch("/api/daily-missions", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Gagal memuat misi.");
    setMissions(json.data ?? []);
  }, []);

  useEffect(() => {
    refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, [refresh]);

  const claim = async (missionKey: string) => {
    setClaiming(missionKey);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/daily-missions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mission_key: missionKey })
      });
      const json = await response.json();
      if (!response.ok) {
        const message = json.error === "ALREADY_CLAIMED" ? "Misi ini sudah pernah diklaim hari ini." :
          json.error === "MISSION_NOT_COMPLETED" ? "Syarat misi belum tercapai." :
          json.message || "Hadiah misi gagal diklaim.";
        throw new Error(message);
      }
      setNotice(`Berhasil! Kamu mendapat +${json.data.reward_xp} XP.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setClaiming("");
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="font-black">← NEXUS CHAT</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">DAILY MISSIONS</span>
        </header>
        <section className="brutal-card bg-[#397BFF] p-6 text-white sm:p-8">
          <p className="text-xs font-black tracking-[.2em]">TODAY'S CHALLENGES</p>
          <h1 className="mt-2 text-4xl font-black sm:text-5xl">Misi Harian</h1>
          <p className="mt-2 text-sm">Progres dihitung dari pesan dan Story yang benar-benar tersimpan.</p>
          {missions[0]?.mission_date && <p className="mt-4 text-xs font-bold">Reset setiap hari • {missions[0].mission_date} (WIB)</p>}
        </section>

        {error && <p role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
        {notice && <p role="status" className="mt-5 rounded-xl border-2 border-black bg-[#B8F34A] p-3 text-sm font-black">{notice}</p>}

        <div className="mt-6 grid gap-4">
          {missions.map(mission => {
            const percent = Math.min(100, Math.round((mission.progress / mission.goal) * 100));
            const disabled = mission.claimed || !mission.completed || Boolean(claiming);
            return (
              <article key={mission.mission_key} className="brutal-card bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black">{mission.title}</h2>
                    <p className="mt-1 text-sm text-zinc-600">{mission.description}</p>
                  </div>
                  <span className="rounded-lg border-2 border-black bg-[#FFE14A] px-3 py-2 text-sm font-black">+{mission.reward_xp} XP</span>
                </div>
                <div className="mt-5 flex items-center justify-between text-xs font-black">
                  <span>PROGRES</span><span>{mission.progress} / {mission.goal}</span>
                </div>
                <div className="mt-2 h-4 overflow-hidden rounded-full border-2 border-black bg-zinc-100">
                  <div className="h-full bg-[#B8F34A] transition-all" style={{ width: `${percent}%` }} />
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold">{mission.claimed ? "Hadiah sudah diambil" : mission.completed ? "Misi selesai, hadiah siap diambil" : "Selesaikan aktivitas untuk membuka hadiah"}</span>
                  <button disabled={disabled} onClick={() => claim(mission.mission_key)} className="rounded-xl border-2 border-black bg-[#FFE14A] px-4 py-3 text-xs font-black shadow-[3px_3px_0_0_#171717] disabled:cursor-not-allowed disabled:opacity-40">
                    {claiming === mission.mission_key ? "Memproses..." : mission.claimed ? "Sudah Diklaim" : "Klaim Hadiah"}
                  </button>
                </div>
              </article>
            );
          })}
          {!missions.length && !loading && <p className="text-sm font-semibold">Belum ada misi aktif.</p>}
          {loading && <p className="text-sm font-semibold">Memuat misi harian...</p>}
        </div>
        <button onClick={() => refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))} className="mt-6 rounded-xl border-2 border-black bg-white px-4 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717]">Refresh Misi</button>
      </div>
    </main>
  );
}
