"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const DEFAULT_MESSAGE = "Terima kasih sudah menghubungi saya. Saya akan membalas segera.";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output;
}

export default function SettingsPage() {
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);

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

  useEffect(() => {
    let alive = true;
    const supported = typeof window !== "undefined"
      && "serviceWorker" in navigator
      && "PushManager" in window
      && "Notification" in window;
    setPushSupported(supported);
    if (supported) {
      navigator.serviceWorker.getRegistration("/")
        .then(registration => registration?.pushManager.getSubscription())
        .then(subscription => { if (alive) setPushEnabled(Boolean(subscription)); })
        .catch(() => { if (alive) setPushEnabled(false); });
    }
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

  async function enablePush() {
    setPushLoading(true); setError(""); setNotice("");
    try {
      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) throw new Error("Kunci VAPID publik belum dipasang di environment deployment.");
      if (!pushSupported) throw new Error("Browser ini belum mendukung Web Push. Coba browser Android yang mendukung notifikasi.");
      if (Notification.permission === "denied") {
        throw new Error("Izin notifikasi diblokir oleh browser. Ubah izin situs melalui pengaturan browser terlebih dahulu.");
      }
      const permission = Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Izin notifikasi belum diberikan.");

      const registration = await navigator.serviceWorker.register("/sw.js");
      const existing = await registration.pushManager.getSubscription();
      const subscription = existing ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource
      });
      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON())
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Pendaftaran perangkat gagal.");
      setPushEnabled(true);
      setNotice("Notifikasi perangkat berhasil diaktifkan. Pengiriman push memerlukan kunci VAPID server.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Push notification gagal diaktifkan.");
    } finally {
      setPushLoading(false);
    }
  }

  async function disablePush() {
    setPushLoading(true); setError(""); setNotice("");
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint })
        });
        const json = await response.json();
        if (!response.ok) throw new Error(json.message || json.error || "Penghentian push gagal.");
        await subscription.unsubscribe();
      }
      setPushEnabled(false);
      setNotice("Notifikasi push dinonaktifkan di perangkat ini.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Push notification gagal dinonaktifkan.");
    } finally {
      setPushLoading(false);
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
          <p className="text-xs font-black tracking-[.2em]">ACCOUNT SETTINGS</p>
          <h1 className="mt-2 text-4xl font-black">Pengaturan</h1>
          <p className="mt-2 text-sm">Atur balasan otomatis dan notifikasi perangkat.</p>
        </section>

        <section className="brutal-card mt-6 bg-white p-5 sm:p-6">
          <p className="text-xs font-black tracking-[.2em]">DEVICE NOTIFICATIONS</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black">Notifikasi Push</h2>
              <p className="mt-1 text-xs text-zinc-500">{pushEnabled ? "Aktif di perangkat ini." : "Belum aktif di perangkat ini."}</p>
            </div>
            <span className={`rounded-lg border-2 border-black px-3 py-2 text-xs font-black ${pushEnabled ? "bg-[#B8F34A]" : "bg-zinc-100"}`}>{pushEnabled ? "AKTIF" : "NONAKTIF"}</span>
          </div>
          <p className="mt-3 text-sm text-zinc-600">Terima pemberitahuan saat ada pesan baru meskipun halaman NEXUS CHAT tidak sedang terbuka.</p>
          {!pushSupported && <p className="mt-3 rounded-lg border-2 border-black bg-amber-100 p-3 text-xs font-bold">Browser ini belum mendukung Web Push atau halaman belum dibuka melalui HTTPS.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {!pushEnabled
              ? <button onClick={enablePush} disabled={!pushSupported || pushLoading} className="rounded-xl border-2 border-black bg-[#397BFF] px-5 py-3 text-sm font-black text-white shadow-[3px_3px_0_0_#171717] disabled:opacity-40">{pushLoading ? "Mengaktifkan..." : "Aktifkan Notifikasi"}</button>
              : <button onClick={disablePush} disabled={pushLoading} className="rounded-xl border-2 border-black bg-[#FF5CA8] px-5 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717] disabled:opacity-40">{pushLoading ? "Mematikan..." : "Nonaktifkan Notifikasi"}</button>}
          </div>
          <p className="mt-3 text-[10px] text-zinc-500">Administrator harus mengatur NEXT_PUBLIC_VAPID_PUBLIC_KEY di deployment serta VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, dan VAPID_SUBJECT sebagai secrets Edge Function agar pengiriman push aktif.</p>
        </section>

        <section className="brutal-card mt-6 bg-white p-5 sm:p-6">
          <p className="text-xs font-black tracking-[.2em]">AUTOMATIC RESPONSE</p>
          <h2 className="mt-2 text-2xl font-black">Auto-Reply</h2>
          <p className="mt-1 text-sm">Balasan otomatis hanya dikirim pada chat pribadi saat ada pesan baru.</p>
          <div className="mt-5 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-black">Aktifkan Auto-Reply</h3>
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
