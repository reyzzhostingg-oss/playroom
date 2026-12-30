"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Report = {
  id: string;
  reporter_id: string;
  target_user_id: string | null;
  message_id: string | null;
  category: string;
  details: string;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  assigned_to: string | null;
  created_at: string;
  reporter: { username: string; display_name: string } | null;
  target: { username: string; display_name: string } | null;
  assignee: { username: string; display_name: string } | null;
};

const statusLabels: Record<string, string> = { open: "BARU", reviewing: "DITINJAU", resolved: "SELESAI", dismissed: "DITOLAK" };

export default function AdminReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (status: string) => {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/admin/reports?status=${status}`, { cache: "no-store" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error === "STAFF_REQUIRED" ? "Akses khusus staf moderasi diperlukan." : "Gagal memuat laporan.");
      setReports(json.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(filter); }, [filter, load]);

  async function update(report: Report, status: Report["status"], assignToMe = false) {
    setBusy(report.id); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/admin/reports?id=${report.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, assignToMe })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Perubahan laporan gagal disimpan.");
      setNotice("Status laporan berhasil diperbarui.");
      await load(filter);
    } catch (err) { setError(err instanceof Error ? err.message : "Terjadi kesalahan."); }
    finally { setBusy(""); }
  }

  return (
    <main className="min-h-screen bg-[#171717] p-4 text-white sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <Link href="/admin" className="font-black text-[#FFE14A]">← CONTROL CENTER</Link>
          <span className="text-xs font-black tracking-widest text-[#FF5CA8]">TRUST & SAFETY</span>
        </header>
        <section className="rounded-2xl border-2 border-black bg-[#FF5CA8] p-6 text-[#171717] shadow-[6px_6px_0_0_#000]">
          <p className="text-xs font-black tracking-[.2em]">MODERATION DESK</p>
          <h1 className="mt-2 text-4xl font-black">Laporan Pengguna</h1>
          <p className="mt-2 text-sm font-semibold">Tinjau laporan dan perbarui statusnya. Isi percakapan privat tidak ditampilkan di halaman ini.</p>
        </section>
        <section className="mt-6 flex flex-wrap gap-2 rounded-2xl border-2 border-black bg-white p-3 text-[#171717] shadow-[4px_4px_0_0_#000]">
          {["all", "open", "reviewing", "resolved", "dismissed"].map(value => (
            <button key={value} onClick={() => setFilter(value)} className={`rounded-lg border-2 border-black px-3 py-2 text-xs font-black ${filter === value ? "bg-[#FFE14A]" : "bg-white"}`}>
              {value === "all" ? "SEMUA" : statusLabels[value]}
            </button>
          ))}
          <span className="ml-auto self-center text-xs font-black">{reports.length} laporan</span>
        </section>
        {error && <p role="alert" className="mt-4 rounded-xl border-2 border-black bg-[#FF5CA8] p-4 font-bold text-[#171717]">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl border-2 border-black bg-[#B8F34A] p-3 font-black text-[#171717]">{notice}</p>}
        <section className="mt-5 space-y-3">
          {reports.map(report => (
            <article key={report.id} className="rounded-2xl border-2 border-black bg-white p-4 text-[#171717] shadow-[4px_4px_0_0_#000]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="text-lg font-black">{report.category.replaceAll("_", " ").toUpperCase()}</p><p className="text-xs text-zinc-600">Pelapor: @{report.reporter?.username ?? "akun"} · Target: {report.target ? `@${report.target.username}` : "tidak ada"}</p></div>
                <span className="rounded-lg border-2 border-black bg-[#FFE14A] px-2 py-1 text-[10px] font-black">{statusLabels[report.status]}</span>
              </div>
              {report.details && <p className="mt-3 whitespace-pre-wrap rounded-xl border-2 border-black/10 bg-zinc-50 p-3 text-sm">{report.details}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-500">
                <span>{new Date(report.created_at).toLocaleString("id-ID")}</span>
                <span>{report.assignee ? `Ditangani @${report.assignee.username}` : "Belum ditugaskan"}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button disabled={!!busy} onClick={() => void update(report, "reviewing", true)} className="rounded-lg border-2 border-black bg-[#397BFF] px-3 py-2 text-xs font-black text-white disabled:opacity-50">{busy === report.id ? "Menyimpan..." : "Ambil & Tinjau"}</button>
                <button disabled={!!busy} onClick={() => void update(report, "resolved")} className="rounded-lg border-2 border-black bg-[#B8F34A] px-3 py-2 text-xs font-black disabled:opacity-50">Tandai Selesai</button>
                <button disabled={!!busy} onClick={() => { if (window.confirm("Tandai laporan ini sebagai ditolak?")) void update(report, "dismissed"); }} className="rounded-lg border-2 border-black bg-white px-3 py-2 text-xs font-black disabled:opacity-50">Tolak Laporan</button>
                <button disabled={!!busy} onClick={() => void update(report, "open")} className="rounded-lg border-2 border-black bg-[#FFE14A] px-3 py-2 text-xs font-black disabled:opacity-50">Buka Kembali</button>
              </div>
              <p className="mt-2 break-all text-[9px] text-zinc-400">ID laporan: {report.id}{report.message_id ? " · Memiliki referensi pesan" : ""}</p>
            </article>
          ))}
          {!loading && reports.length === 0 && !error && <p className="rounded-xl border-2 border-white/20 p-6 text-center text-sm text-zinc-300">Tidak ada laporan pada filter ini.</p>}
          {loading && <p className="p-6 text-center text-sm font-bold text-zinc-300">Memuat laporan...</p>}
        </section>
      </div>
    </main>
  );
}
