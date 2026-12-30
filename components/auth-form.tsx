"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const supabase = createClient();
      if (mode === "register") {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { username: username.trim().toLowerCase(), display_name: username.trim() } }
        });
        if (authError) throw authError;
        if (data.session) {
          router.replace("/dashboard");
          router.refresh();
        } else {
          setNotice("Pendaftaran berhasil. Periksa email untuk verifikasi sebelum masuk.");
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(), password
        });
        if (authError) throw authError;
        router.replace("/dashboard");
        router.refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Terjadi kesalahan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function googleSignIn() {
    setBusy(true); setError(""); setNotice("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` }
      });
      if (error) throw error;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google Sign-In gagal.");
      setBusy(false);
    }
  }

  async function sendPasswordReset() {
    setBusy(true); setError(""); setNotice("");
    try {
      const address = email.trim().toLowerCase();
      if (!address) throw new Error("Masukkan email akun terlebih dahulu.");
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(address, {
        redirectTo: `${window.location.origin}/auth/callback?next=%2Freset-password`
      });
      if (error) throw error;
      setNotice("Jika email terdaftar, tautan reset password akan dikirim. Periksa kotak masuk dan spam.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Permintaan reset gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {mode === "register" && (
        <label className="field-label">Username
          <input className="field" value={username} onChange={event => setUsername(event.target.value)}
            minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required placeholder="username_kamu" autoComplete="username" />
        </label>
      )}
      <label className="field-label">Email
        <input className="field" type="email" value={email} onChange={event => setEmail(event.target.value)}
          required placeholder="nama@email.com" autoComplete="email" />
      </label>
      <label className="field-label">Password
        <input className="field" type="password" value={password} onChange={event => setPassword(event.target.value)}
          minLength={8} required placeholder="Minimal 8 karakter"
          autoComplete={mode === "login" ? "current-password" : "new-password"} />
      </label>
      {mode === "login" && (
        <div className="text-right">
          <button type="button" onClick={sendPasswordReset} disabled={busy}
            className="text-xs font-extrabold text-[#7131d1] underline disabled:opacity-40">
            Lupa password? Kirim tautan reset
          </button>
        </div>
      )}
      {error && <p role="alert" className="rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-semibold">{error}</p>}
      {notice && <p role="status" className="rounded-xl border-2 border-black bg-lime-100 p-3 text-sm font-semibold">{notice}</p>}
      <button className="brutal-button w-full bg-[#9747FF] text-white" disabled={busy}>
        {busy ? "Memproses..." : mode === "login" ? "Masuk ke Nexus →" : "Buat akun Nexus →"}
      </button>
      <div className="flex items-center gap-3 text-xs font-bold text-zinc-400">
        <span className="h-px flex-1 bg-zinc-200" /><span>ATAU</span><span className="h-px flex-1 bg-zinc-200" />
      </div>
      <button type="button" onClick={googleSignIn} disabled={busy} className="brutal-button w-full bg-white text-black">
        G Lanjutkan dengan Google
      </button>
      <p className="text-center text-sm text-zinc-600">
        {mode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
        <Link className="font-extrabold text-[#7131d1] underline" href={mode === "login" ? "/register" : "/login"}>
          {mode === "login" ? "Daftar" : "Masuk"}
        </Link>
      </p>
    </form>
  );
}
