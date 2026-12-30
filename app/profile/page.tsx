"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Profile = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  created_at?: string;
};

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/profile", { cache: "no-store" })
      .then(async response => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.message || "Gagal memuat profil.");
        if (!json.data) throw new Error("Profil belum tersedia untuk akun ini.");
        if (alive) {
          setProfile(json.data);
          setDisplayName(json.data.display_name ?? "");
          setBio(json.data.bio ?? "");
          setAvatarUrl(json.data.avatar_url ?? "");
        }
      })
      .catch(err => { if (alive) setError(err instanceof Error ? err.message : "Terjadi kesalahan."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  async function save() {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName,
          bio,
          avatar_url: avatarUrl.trim() || null
        })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || "Profil gagal disimpan.");
      setProfile(current => current ? { ...current, ...json.data } : json.data);
      setNotice("Profil berhasil diperbarui.");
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
          <span className="text-xs font-black tracking-widest text-[#9747FF]">YOUR PROFILE</span>
        </header>
        <section className="brutal-card bg-[#397BFF] p-6 text-white sm:p-8">
          <p className="text-xs font-black tracking-[.2em]">PROFILE SETTINGS</p>
          <h1 className="mt-2 text-4xl font-black">Profil Saya</h1>
          <p className="mt-2 text-sm">Atur nama tampilan dan informasi yang dilihat temanmu.</p>
        </section>
        <section className="brutal-card mt-6 bg-white p-5 sm:p-7">
          <div className="flex items-center gap-4">
            <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-black bg-[#FFE14A] text-3xl font-black text-black">
              {avatarUrl ? <img src={avatarUrl} alt="Pratinjau avatar" className="size-full object-cover" /> : (displayName || profile?.username || "N").slice(0,1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xl font-black">{displayName || profile?.username || "Nexus User"}</p>
              <p className="truncate text-sm text-zinc-500">@{profile?.username || "username"}</p>
            </div>
          </div>

          <label className="mt-6 grid gap-2 text-sm font-black">Username
            <input value={profile?.username ?? ""} readOnly className="field bg-zinc-100 text-zinc-500" />
          </label>
          <label className="mt-4 grid gap-2 text-sm font-black">Nama tampilan
            <input value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={48} required className="field" placeholder="Nama yang tampil di chat" />
          </label>
          <label className="mt-4 grid gap-2 text-sm font-black">Bio
            <textarea value={bio} onChange={event => setBio(event.target.value)} maxLength={240} rows={3} className="field resize-y" placeholder="Ceritakan sedikit tentang dirimu..." />
          </label>
          <label className="mt-4 grid gap-2 text-sm font-black">URL avatar
            <input type="url" value={avatarUrl} onChange={event => setAvatarUrl(event.target.value)} maxLength={2048} className="field" placeholder="https://..." />
          </label>
          <p className="mt-2 text-[10px] text-zinc-500">Gunakan tautan gambar yang aman dan dapat diakses publik. Jangan masukkan informasi sensitif ke bio.</p>
          {error && <p role="alert" className="mt-4 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
          {notice && <p role="status" className="mt-4 rounded-xl border-2 border-black bg-[#B8F34A] p-3 text-sm font-bold">{notice}</p>}
          <button onClick={save} disabled={loading || saving || !displayName.trim()} className="mt-5 rounded-xl border-2 border-black bg-[#9747FF] px-5 py-3 text-sm font-black text-white shadow-[3px_3px_0_0_#171717] disabled:opacity-50">
            {loading ? "Memuat..." : saving ? "Menyimpan..." : "Simpan Profil"}
          </button>
        </section>
      </div>
    </main>
  );
}
