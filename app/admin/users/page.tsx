"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type AdminUser = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
  role: string;
  verified: boolean;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [total, setTotal] = useState(0);

  const loadUsers = useCallback(async (search = query) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ q: search, limit: "50" });
      const response = await fetch(`/api/admin/users?${params.toString()}`, { cache: "no-store" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error === "ADMIN_REQUIRED" ? "Akses khusus admin diperlukan." : "Gagal memuat daftar pengguna.");
      setUsers(json.data ?? []);
      setTotal(json.pagination?.total ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => { void loadUsers(""); }, [loadUsers]);

  return (
    <main className="min-h-screen bg-[#171717] p-4 text-white sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <Link href="/admin" className="font-black text-[#FFE14A]">← CONTROL CENTER</Link>
          <span className="text-xs font-black tracking-widest text-[#B8F34A]">NEXUS SECURITY</span>
        </header>
        <section className="rounded-2xl border-2 border-black bg-[#9747FF] p-6 text-white shadow-[6px_6px_0_0_#000]">
          <p className="text-xs font-black tracking-[.2em]">USER MANAGEMENT</p>
          <h1 className="mt-2 text-4xl font-black">Pengguna</h1>
          <p className="mt-2 text-sm text-white/80">Daftar akun dari database NEXUS CHAT. Data pribadi sensitif tidak ditampilkan.</p>
        </section>
        <section className="mt-6 rounded-2xl border-2 border-black bg-white p-4 text-[#171717] shadow-[5px_5px_0_0_#000]">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void loadUsers(query); }} placeholder="Cari username..." className="min-w-0 flex-1 rounded-xl border-2 border-black px-4 py-3 text-sm font-bold outline-none" />
            <button onClick={() => void loadUsers(query)} className="rounded-xl border-2 border-black bg-[#FFE14A] px-5 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717]">Cari Pengguna</button>
          </div>
          <div className="mt-4 flex items-center justify-between text-sm font-black"><span>Total akun</span><span>{total.toLocaleString("id-ID")}</span></div>
        </section>
        {error && <p role="alert" className="mt-4 rounded-xl border-2 border-black bg-[#FF5CA8] p-4 font-bold text-[#171717]">{error}</p>}
        <section className="mt-5 space-y-3">
          {users.map((user) => (
            <article key={user.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-black bg-white p-4 text-[#171717] shadow-[4px_4px_0_0_#000]">
              <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-black bg-[#FFE14A] font-black">
                {user.avatar_url ? <img src={user.avatar_url} alt="" className="size-full object-cover" /> : user.username.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-black">{user.display_name}</p>
                <p className="truncate text-xs text-zinc-600">@{user.username}</p>
                <p className="mt-1 text-[10px] text-zinc-500">Bergabung {new Date(user.created_at).toLocaleDateString("id-ID")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-lg border-2 border-black bg-[#B8F34A] px-2 py-1 text-[10px] font-black">{user.role.toUpperCase()}</span>
                {user.verified && <span className="rounded-lg border-2 border-black bg-[#397BFF] px-2 py-1 text-[10px] font-black text-white">VERIFIED</span>}
              </div>
            </article>
          ))}
          {!loading && users.length === 0 && !error && <p className="rounded-xl border-2 border-white/20 p-6 text-center text-sm text-zinc-300">Tidak ada pengguna yang cocok.</p>}
          {loading && <p className="p-6 text-center text-sm font-bold text-zinc-300">Memuat pengguna...</p>}
        </section>
      </div>
    </main>
  );
}
