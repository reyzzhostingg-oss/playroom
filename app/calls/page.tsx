"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Call = {
  id: string;
  conversation_id: string;
  started_by: string;
  call_type: "voice" | "video";
  status: "ringing" | "active" | "ended" | "missed" | "rejected";
  created_at: string;
  nexus_conversations: { title: string | null; kind: string } | null;
};

export default function CallsPage() {
  const [items, setItems] = useState<Call[]>([]);\n  const [currentUserId, setCurrentUserId] = useState("");\n  const [busyCallId, setBusyCallId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    const response = await fetch("/api/calls/history", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || "Riwayat panggilan tidak dapat dimuat.");
    setItems(json.data ?? []);\n    setCurrentUserId(json.current_user_id ?? "");
  }, []);

  useEffect(() => {
    refresh().catch(err => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, [refresh]);

  const rejectCall = async (callId: string) => {
    setBusyCallId(callId);
    setError("");
    try {
      const response = await fetch(`/api/calls/${callId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject" })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Panggilan gagal ditolak.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Panggilan gagal ditolak.");
    } finally {
      setBusyCallId("");
    }
  };

  const statusText = (status: Call["status"]) => ({
    ringing: "Memanggil",
    active: "Sedang berlangsung",
    ended: "Selesai",
    missed: "Tidak terjawab",
    rejected: "Ditolak"
  }[status] ?? status.toUpperCase());

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="font-black">← NEXUS CHAT</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">CALL HISTORY</span>
        </header>
        <section className="brutal-card bg-[#FF5CA8] p-6 sm:p-8">
          <p className="text-xs font-black tracking-[.2em]">VOICE & VIDEO</p>
          <h1 className="mt-2 text-4xl font-black">Riwayat Panggilan</h1>
          <p className="mt-2 text-sm">Lihat panggilan suara dan video dari percakapanmu.</p>
        </section>

        {error && <p role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
        <div className="mt-6 flex items-center justify-between gap-3">
          <h2 className="text-xl font-black">Aktivitas terbaru</h2>
          <button onClick={() => refresh().catch(err => setError(err instanceof Error ? err.message : "Gagal memuat."))}
            className="rounded-lg border-2 border-black bg-white px-3 py-2 text-xs font-black">Refresh</button>
        </div>

        <div className="mt-4 space-y-3">
          {items.map(call => {
            const active = call.status === "ringing" || call.status === "active";
            return (
              <article key={call.id} className="brutal-card flex flex-wrap items-center justify-between gap-3 bg-white p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`grid size-12 shrink-0 place-items-center rounded-xl border-2 border-black text-2xl ${call.call_type === "video" ? "bg-[#397BFF] text-white" : "bg-[#B8F34A]"}`}>
                    {call.call_type === "video" ? "▣" : "☎"}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-black">{call.nexus_conversations?.title || (call.nexus_conversations?.kind === "direct" ? "Chat Pribadi" : "Percakapan")}</p>
                    <p className="mt-1 text-xs text-zinc-500">{call.call_type === "video" ? "Panggilan video" : "Panggilan suara"} · {new Date(call.created_at).toLocaleString("id-ID")}</p>
                    <p className={`mt-1 text-[10px] font-black ${active ? "text-[#7131d1]" : "text-zinc-500"}`}>{statusText(call.status)}</p>
                  </div>
                </div>
                {active && call.status === "ringing" && call.started_by !== currentUserId ? (
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => rejectCall(call.id)} disabled={busyCallId === call.id} className="rounded-xl border-2 border-black bg-white px-4 py-3 text-xs font-black disabled:opacity-50">{busyCallId === call.id ? "Memproses..." : "Tolak"}</button>
                    <Link href={`/calls/${call.id}`} className="rounded-xl border-2 border-black bg-[#B8F34A] px-4 py-3 text-xs font-black shadow-[3px_3px_0_0_#171717]">Terima</Link>
                  </div>
                ) : active ? <Link href={`/calls/${call.id}`} className="rounded-xl border-2 border-black bg-[#FFE14A] px-4 py-3 text-xs font-black shadow-[3px_3px_0_0_#171717]">Buka Panggilan</Link> : null}
              </article>
            );
          })}
          {!items.length && !loading && <p className="py-10 text-center text-sm font-semibold text-zinc-500">Belum ada riwayat panggilan.</p>}
          {loading && <p className="py-10 text-center text-sm font-semibold">Memuat riwayat panggilan...</p>}
        </div>
      </div>
    </main>
  );
}
