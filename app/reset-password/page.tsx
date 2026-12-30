"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      if (password.length < 8) throw new Error("Password minimal 8 karakter.");
      if (password !== confirmPassword) throw new Error("Konfirmasi password belum cocok.");
      const supabase = createClient();
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) throw new Error("Sesi reset tidak ditemukan. Minta tautan reset baru dari halaman Login.");
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setNotice("Password berhasil diperbarui. Kamu akan diarahkan ke halaman Login.");
      window.setTimeout(() => {
        router.replace("/login");
        router.refresh();
      }, 1200);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Password gagal diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f7f4] p-5">
      <section className="brutal-card w-full max-w-md bg-white p-6 sm:p-8">
        <Link href="/login" className="text-sm font-black">← Kembali ke Login</Link>
        <p className="mt-7 text-xs font-black tracking-[.2em] text-[#9747FF]">ACCOUNT RECOVERY</p>
        <h1 className="mt-2 text-4xl font-black">Password Baru</h1>
        <p className="mt-2 text-sm text-zinc-600">Buat password baru untuk akun NEXUS CHAT.</p>
        <form onSubmit={save} className="mt-6 space-y-4">
          <label className="grid gap-2 text-sm font-black">Password baru
            <input className="field" type="password" minLength={8} autoComplete="new-password"
              value={password} onChange={event => setPassword(event.target.value)} required />
          </label>
          <label className="grid gap-2 text-sm font-black">Ulangi password
            <input className="field" type="password" minLength={8} autoComplete="new-password"
              value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required />
          </label>
          {error && <p role="alert" className="rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
          {notice && <p role="status" className="rounded-xl border-2 border-black bg-[#B8F34A] p-3 text-sm font-bold">{notice}</p>}
          <button disabled={busy || !password || !confirmPassword}
            className="brutal-button w-full bg-[#9747FF] text-white disabled:opacity-40">
            {busy ? "Menyimpan..." : "Simpan Password"}
          </button>
        </form>
      </section>
    </main>
  );
}
