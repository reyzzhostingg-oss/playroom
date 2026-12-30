"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
type Row = { user_id: string; role: string; updated_at: string; profile: { username: string; display_name: string } | null };
const roleOptions = ["owner","super_admin","admin","moderator","support","user"];
export default function AdminRolesPage() {
  const [rows,setRows] = useState<Row[]>([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [search,setSearch] = useState("");
  const [query,setQuery] = useState("");
  const load = useCallback(async () => {
    setBusy(true); setError("");
    try { const params = new URLSearchParams(); if (query.trim()) params.set("q", query.trim()); const res = await fetch("/api/admin/roles?" + params.toString(),{cache:"no-store"}); const body = await res.json(); if(!res.ok) throw new Error(body.message || body.error || "Gagal memuat role."); setRows(body.data ?? []); }
    catch(e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); } finally { setBusy(false); }
  },[query]);
  useEffect(()=>{ void load(); },[load]);
  async function changeRole(row:Row, role:string) {
    if(role===row.role) return;
    if(!window.confirm(`Ubah role @${row.profile?.username ?? row.user_id} menjadi ${role.toUpperCase()}?`)) return;
    setBusy(true); setError(""); setNotice("");
    try { const res=await fetch("/api/admin/roles",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({userId:row.user_id,role})}); const body=await res.json(); if(!res.ok) throw new Error(body.message || body.error || "Perubahan role gagal."); setNotice("Role berhasil diperbarui dan tercatat di audit log."); await load(); }
    catch(e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); } finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-[#f7f7f4] p-5 sm:p-8"><div className="mx-auto max-w-5xl">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><Link href="/admin" className="font-black">← Admin Control Center</Link><span className="text-xs font-black tracking-widest text-[#9747FF]">OWNER ONLY</span></header>
    <section className="rounded-2xl border-[3px] border-black bg-[#171717] p-6 text-white shadow-[6px_6px_0_0_#171717]"><p className="text-xs font-black tracking-widest text-[#B8F34A]">SECURITY CENTER</p><h1 className="mt-2 text-4xl font-black">Role & Permissions</h1><p className="mt-2 text-sm text-zinc-300">Hanya Owner yang dapat mengubah role. Perubahan role otomatis dicatat ke audit log.</p></section>
    {error && <p role="alert" className="mt-5 rounded-xl border-2 border-black bg-[#FF5CA8] p-3 text-sm font-bold">{error}</p>}
    {notice && <p role="status" className="mt-5 rounded-xl border-2 border-black bg-[#B8F34A] p-3 text-sm font-bold">{notice}</p>}
    <div className="mt-5 flex flex-col gap-2 sm:flex-row"><input value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")setQuery(search);}} placeholder="Cari username..." className="min-w-0 flex-1 rounded-lg border-2 border-black bg-white px-4 py-3 text-sm"/><button onClick={()=>setQuery(search)} disabled={busy} className="rounded-lg border-2 border-black bg-[#FFE14A] px-4 py-3 text-sm font-black">Cari / Refresh</button></div><p className="mt-3 text-xs font-bold text-zinc-500">Menampilkan maksimal 100 akun per pencarian.</p>
    <div className="mt-4 space-y-3">{rows.map(row=><article key={row.user_id} className="rounded-xl border-2 border-black bg-white p-4 shadow-[3px_3px_0_0_#171717]"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-black">{row.profile?.display_name || row.profile?.username || "Pengguna"}</p><p className="text-xs text-zinc-500">@{row.profile?.username || "akun"} · {row.user_id.slice(0,8)}</p><p className="mt-1 text-[10px] text-zinc-400">Diperbarui {new Date(row.updated_at).toLocaleString("id-ID")}</p></div><select aria-label={`Role ${row.profile?.username || row.user_id}`} value={row.role} disabled={busy} onChange={e=>void changeRole(row,e.target.value)} className="rounded-lg border-2 border-black bg-[#FFE14A] px-3 py-2 text-sm font-black">{roleOptions.map(role=><option key={role} value={role}>{role.toUpperCase()}</option>)}</select></div></article>)}
    {!rows.length && !busy && <p className="rounded-xl border-2 border-black bg-white p-5 text-sm">Tidak ada akun yang cocok atau akun tidak dapat diakses.</p>}</div>
    {busy && <p className="mt-4 text-sm font-bold">Memproses...</p>}
  </div></main>;
}
