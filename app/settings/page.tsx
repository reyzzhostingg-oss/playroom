"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const DEFAULT_MESSAGE = "Terima kasih sudah menghubungi saya. Saya akan membalas segera.";

export default function SettingsPage() {
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/auto-reply", { cache: "no-store" })
      .then(async response => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.message || "Gagal memuat pengaturan.");
        if (alive) {
          setEnabled(Boolean(json.data?.enabled));
          setMessage(json.data?.message || DEFAULT_MESSAGE);
        }
      })
      .catch(err => { if (alive) setError(err instanceof Error ? err.message : "Terjadi kesalahan."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  async function save() {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/auto-reply", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, message })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || "Pengaturan gagal disimpan.");
      setEnabled(Boolean(json.data.enabled));
      setMessage(json.data.message);
      setNotice("Pengaturan Auto-Reply berhasil disimpan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-3xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="font-black">← NEXUS CHAT</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">ACCOUNT SETTINGS</span>
        </header>
        <section className="brutal-card bg-[#FFE14A] p-6 sm:p-8">
          <p className="text-xs font-black tracking-[.2em]">AUTOMATIC RESPONSE</p>
          <h1 className="mt-2 text-4xl font-black">Auto-Reply</h1>
          <p className="mt-2 text-sm">Balasan otomatis hanya dikirim pada chat pribadi saat ada pesan baru.</p>
        </section>
        <section className="brutal-card mt-6 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-black">Aktifkan Auto-Reply</h2>
              <p className="mt-1 text-xs text-zinc-500">Ada jeda 12 jam per chat agar tidak mengirim berulang.</p>
            </div>
            <button type="button" role="switch" aria-checked={enabled} disabled={loading}
              onClick={() => setEnabled(value => !value)}
              className={`relative h-8 w-14 rounded-full border-2 border-black transition ${enabled ? "bg-[#B8F34A]" : "bg-zinc-200"}`}>
              <span className={`absolute top-1 size-5 rounded-full border-2 border-black bg-white transition-all ${enabled ? "left-7" : "left-1"}`} />
            </button>
          </div>
          <label className="mt-6 grid gap-2 text-sm font-black">Pesan balasan
            <textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={500} rows={4}
              className="rounded-xl border-2 border-black p-3 font-medium outline-none focus:ring-2 focus:ring-[#9747FF]" />
          </label>
          <div className="mt-2 flex justify-between text-[10px] text-zinc-500"><span>Maksimal 500 karakter.</span><span>{message.length}/500</span></div>
          {error && <p role="alert" className="mt-4 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
          {notice && <p role="status" className="mt-4 rounded-xl border-2 border-black bg-[#B8F34A] p-3 text-sm font-bold">{notice}</p>}
          <button onClick={save} disabled={loading || saving || !message.trim()}
            className="mt-5 rounded-xl border-2 border-black bg-[#9747FF] px-5 py-3 text-sm font-black text-white shadow-[3px_3px_0_0_#171717] disabled:opacity-50">
            {loading ? "Memuat..." : saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </button>
        </section>
      </div>
    </main>
  );
}
