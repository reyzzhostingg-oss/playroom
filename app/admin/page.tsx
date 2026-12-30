"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type AdminData = {
  role: string;
  stats: {
    total_users: number;
    new_users_7d: number;
    total_messages: number;
    total_groups: number;
    total_channels: number;
    total_communities: number;
    total_game_rooms: number;
    total_calls: number;
    online_users: number | null;
  };
  maintenance: { enabled: boolean; message: string; updated_at: string } | null;
  settings: { key: string; value: unknown; updated_at: string }[];
  feature_flags: { feature_key: string; enabled: boolean; config: unknown; updated_at: string }[];
  verified_users: { user_id: string; reason: string; verified_at: string; permanent: boolean; profile: { username: string; display_name: string } | null }[];
  audit_logs: { id: number; action: string; target_type: string | null; target_id: string | null; created_at: string; actor: { username: string; display_name: string } | null }[];
};

export default function AdminPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [maintenance, setMaintenance] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState("NEXUS CHAT sedang dalam pemeliharaan.");
  const [username, setUsername] = useState("");
  const [reason, setReason] = useState("");
  const [permanent, setPermanent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [userId, setUserId] = useState("");
  const [sqlCopied, setSqlCopied] = useState(false);

  const refresh = useCallback(async () => {
    setError("");
    const response = await fetch("/api/admin/overview", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) {
      if (json.user_id) setUserId(json.user_id);
      throw new Error(json.message || "Panel Admin tidak dapat dibuka.");
    }
    setData(json.data);
    setMaintenance(Boolean(json.data.maintenance?.enabled));
    setMaintenanceMessage(json.data.maintenance?.message || "NEXUS CHAT sedang dalam pemeliharaan.");
    setUserId("");
  }, []);

  useEffect(() => {
    refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))
      .finally(() => setLoading(false));
  }, [refresh]);

  async function updateMaintenance() {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/overview", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "maintenance", enabled: maintenance, message: maintenanceMessage })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Pengaturan maintenance gagal disimpan.");
      setNotice(maintenance ? "Mode maintenance aktif." : "Mode maintenance dinonaktifkan.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyUser(verified: boolean) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/overview", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verification", username, verified, reason, permanent })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Verifikasi gagal diproses.");
      setNotice(verified ? `@${username} berhasil diverifikasi.` : `Verifikasi @${username} dicabut.`);
      setUsername(""); setReason(""); setPermanent(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/dashboard" className="font-black">← NEXUS CHAT</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">OWNER CONTROL CENTER</span>
        </header>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/admin/users" className="rounded-xl border-2 border-black bg-[#FFE14A] px-4 py-3 text-sm font-black text-[#171717] shadow-[3px_3px_0_0_#171717]">Kelola Pengguna →</Link>
          <Link href="/admin/reports" className="rounded-xl border-2 border-black bg-[#FF5CA8] px-4 py-3 text-sm font-black text-[#171717] shadow-[3px_3px_0_0_#171717]">Moderasi Laporan →</Link>
          <Link href="/admin/roles" className="rounded-xl border-2 border-black bg-[#B8F34A] px-4 py-3 text-sm font-black text-[#171717] shadow-[3px_3px_0_0_#171717]">Role & Permissions →</Link>
          <Link href="/admin/audit" className="rounded-xl border-2 border-black bg-[#397BFF] px-4 py-3 text-sm font-black text-white shadow-[3px_3px_0_0_#171717]">Audit Log Lengkap →</Link>
          <Link href="/admin/games" className="rounded-xl border-2 border-black bg-[#9747FF] px-4 py-3 text-sm font-black text-white shadow-[3px_3px_0_0_#171717]">Game Management →</Link>
          <Link href="/admin/economy" className="rounded-xl border-2 border-black bg-[#FF5CA8] px-4 py-3 text-sm font-black text-[#171717] shadow-[3px_3px_0_0_#171717]">Economy Center →</Link>
        </div>
        <section className="brutal-card bg-[#171717] p-6 text-white sm:p-8">
          <p className="text-xs font-black tracking-[.2em] text-[#B8F34A]">NEXUS OPERATIONS</p>
          <h1 className="mt-2 text-4xl font-black sm:text-5xl">Admin Control Center</h1>
          <p className="mt-2 text-sm text-zinc-300">Kontrol maintenance, verifikasi akun, dan catatan audit.</p>
          {data && <p className="mt-4 inline-flex rounded-lg border-2 border-white/40 px-3 py-2 text-xs font-black">ROLE: {data.role.toUpperCase()}</p>}
        </section>

        {error && <div role="alert" className="mt-5 rounded-xl border-2 border-black bg-pink-100 p-4 text-sm font-bold">
          <p>{error}</p>
          {userId && <p className="mt-2 break-all text-xs">ID akun saat ini: {userId}</p>}
          {error.includes("belum diberi role") && userId && (
            <div className="mt-3 rounded-xl border-2 border-black bg-white p-3 text-black">
              <p className="text-sm font-black">Tetapkan akun ini sebagai Owner</p>
              <p className="mt-1 text-xs font-medium">Salin SQL berikut, lalu jalankan secara manual di Supabase Dashboard → SQL Editor. Pastikan ID akun ini benar-benar milik pemilik proyek.</p>
              <pre className="mt-3 overflow-x-auto rounded-lg border-2 border-black bg-zinc-100 p-3 text-[10px] leading-5">{`insert into public.nexus_user_roles (user_id, role, permissions)
values ('${userId}', 'owner', '{}'::jsonb)
on conflict (user_id) do update
set role = 'owner', permissions = '{}'::jsonb, updated_at = now();`}</pre>
              <button type="button" onClick={() => {
                const sql = `insert into public.nexus_user_roles (user_id, role, permissions)
values ('${userId}', 'owner', '{}'::jsonb)
on conflict (user_id) do update
set role = 'owner', permissions = '{}'::jsonb, updated_at = now();`;
                navigator.clipboard.writeText(sql).then(() => setSqlCopied(true)).catch(() => setError("Tidak dapat menyalin SQL. Salin teks di atas secara manual."));
              }} className="mt-3 rounded-lg border-2 border-black bg-[#FFE14A] px-4 py-2 text-xs font-black">{sqlCopied ? "SQL Tersalin" : "Salin SQL Owner"}</button>
              <p className="mt-2 text-[10px] font-medium text-zinc-600">Jangan jalankan untuk akun lain atau pengguna yang tidak dipercaya. Perubahan hanya berlaku setelah SQL dijalankan manual.</p>
            </div>
          )}
        </div>}
        {notice && <p role="status" className="mt-5 rounded-xl border-2 border-black bg-[#B8F34A] p-3 text-sm font-black">{notice}</p>}

        {data && (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="brutal-card bg-[#FFE14A] p-5"><p className="text-xs font-black">TOTAL USERS</p><p className="mt-2 text-4xl font-black">{data.stats.total_users.toLocaleString("id-ID")}</p></div>
              <div className="brutal-card bg-[#B8F34A] p-5"><p className="text-xs font-black">NEW USERS · 7 DAYS</p><p className="mt-2 text-4xl font-black">{data.stats.new_users_7d.toLocaleString("id-ID")}</p></div>
              <div className="brutal-card bg-[#397BFF] p-5 text-white"><p className="text-xs font-black">TOTAL MESSAGES</p><p className="mt-2 text-4xl font-black">{data.stats.total_messages.toLocaleString("id-ID")}</p></div>
              <div className="brutal-card bg-[#FF5CA8] p-5"><p className="text-xs font-black">GROUPS</p><p className="mt-2 text-4xl font-black">{data.stats.total_groups.toLocaleString("id-ID")}</p></div>
              <div className="brutal-card bg-white p-5"><p className="text-xs font-black">CHANNELS</p><p className="mt-2 text-4xl font-black">{data.stats.total_channels.toLocaleString("id-ID")}</p></div>
              <div className="brutal-card bg-white p-5"><p className="text-xs font-black">COMMUNITIES</p><p className="mt-2 text-4xl font-black">{data.stats.total_communities.toLocaleString("id-ID")}</p></div>
              <div className="brutal-card bg-white p-5"><p className="text-xs font-black">GAME ROOMS</p><p className="mt-2 text-4xl font-black">{data.stats.total_game_rooms.toLocaleString("id-ID")}</p></div>
              <div className="brutal-card bg-white p-5"><p className="text-xs font-black">CALL RECORDS</p><p className="mt-2 text-4xl font-black">{data.stats.total_calls.toLocaleString("id-ID")}</p></div>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="brutal-card bg-[#FFE14A] p-5"><p className="text-xs font-black">AUDIT LOGS</p><p className="mt-2 text-4xl font-black">{data.audit_logs.length}</p></div>
              <div className="brutal-card bg-[#397BFF] p-5 text-white"><p className="text-xs font-black">VERIFIED USERS</p><p className="mt-2 text-4xl font-black">{data.verified_users.length}</p></div>
              <div className="brutal-card bg-[#FF5CA8] p-5"><p className="text-xs font-black">MAINTENANCE</p><p className="mt-2 text-2xl font-black">{maintenance ? "ON" : "OFF"}</p></div>
            </div>

            <section className="brutal-card mt-6 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-2xl font-black">Mode Maintenance</h2><p className="mt-1 text-sm text-zinc-500">Simpan status dan pesan maintenance aplikasi.</p></div>
                <button type="button" role="switch" aria-checked={maintenance} onClick={() => setMaintenance(value => !value)}
                  className={`relative h-8 w-14 rounded-full border-2 border-black ${maintenance ? "bg-[#B8F34A]" : "bg-zinc-200"}`}>
                  <span className={`absolute top-1 size-5 rounded-full border-2 border-black bg-white ${maintenance ? "left-7" : "left-1"}`} />
                </button>
              </div>
              <label className="mt-5 grid gap-2 text-sm font-black">Pesan maintenance
                <textarea value={maintenanceMessage} onChange={event => setMaintenanceMessage(event.target.value)} maxLength={240} rows={2} className="field resize-y" />
              </label>
              <button onClick={updateMaintenance} disabled={busy || !maintenanceMessage.trim()} className="mt-4 rounded-xl border-2 border-black bg-[#9747FF] px-5 py-3 text-sm font-black text-white shadow-[3px_3px_0_0_#171717] disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan Maintenance"}</button>
            </section>

            <section className="brutal-card mt-6 bg-white p-5 sm:p-6">
              <h2 className="text-2xl font-black">Verifikasi Pengguna</h2>
              <p className="mt-1 text-sm text-zinc-500">Berikan atau cabut tanda verified berdasarkan username.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-black">Username
                  <input value={username} onChange={event => setUsername(event.target.value)} maxLength={24} placeholder="username" className="field" />
                </label>
                <label className="grid gap-1 text-xs font-black">Alasan
                  <input value={reason} onChange={event => setReason(event.target.value)} maxLength={240} placeholder="Alasan verifikasi" className="field" />
                </label>
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={permanent} onChange={event => setPermanent(event.target.checked)} /> Verifikasi permanen</label>
              <div className="mt-4 flex flex-wrap gap-2">
                <button disabled={busy || !username.trim()} onClick={() => verifyUser(true)} className="rounded-xl border-2 border-black bg-[#B8F34A] px-4 py-3 text-xs font-black disabled:opacity-50">Verifikasi Akun</button>
                <button disabled={busy || !username.trim()} onClick={() => verifyUser(false)} className="rounded-xl border-2 border-black bg-white px-4 py-3 text-xs font-black disabled:opacity-50">Cabut Verifikasi</button>
              </div>
              <div className="mt-5 space-y-2">{data.verified_users.map(item => (
                <div key={item.user_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-black p-3">
                  <div><p className="font-black">{item.profile?.display_name || item.profile?.username || item.user_id.slice(0,8)}</p><p className="text-xs text-zinc-500">@{item.profile?.username || "akun"} · {item.permanent ? "Permanen" : "Terdaftar"}</p></div>
                  <span className="rounded-md border-2 border-black bg-[#B8F34A] px-2 py-1 text-[10px] font-black">VERIFIED</span>
                </div>
              ))}{!data.verified_users.length && <p className="text-sm text-zinc-500">Belum ada akun terverifikasi.</p>}</div>
            </section>

            <section className="brutal-card mt-6 bg-white p-5 sm:p-6">
              <h2 className="text-2xl font-black">Audit Log</h2>
              <div className="mt-4 divide-y-2 divide-black/10">{data.audit_logs.map(log => (
                <div key={log.id} className="flex flex-wrap justify-between gap-2 py-3">
                  <div><p className="font-bold">{log.action}</p><p className="text-xs text-zinc-500">{log.actor?.display_name || log.actor?.username || "Admin"} · {log.target_type || "event"} {log.target_id || ""}</p></div>
                  <time className="text-xs text-zinc-500">{new Date(log.created_at).toLocaleString("id-ID")}</time>
                </div>
              ))}{!data.audit_logs.length && <p className="py-3 text-sm text-zinc-500">Belum ada aktivitas admin.</p>}</div>
            </section>
          </>
        )}
        {loading && <p className="mt-6 text-sm font-semibold">Memuat Admin Control Center...</p>}
        <button onClick={() => refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Terjadi kesalahan."))} className="mt-6 rounded-xl border-2 border-black bg-white px-4 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717]">Refresh Admin Data</button>
      </div>
    </main>
  );
}
