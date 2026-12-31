"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LockKeyhole, Mail, UserRound, UserRoundPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (mode === "register" && password !== passwordConfirm) {
      setError("Konfirmasi password belum sama.");
      return;
    }
    if (mode === "register" && !agreed) {
      setError("Setujui Syarat & Ketentuan dan Kebijakan Privasi terlebih dahulu.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      if (mode === "register") {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { username: username.trim().toLowerCase(), display_name: username.trim(), terms_accepted: true, terms_version: "2026-12-31", terms_accepted_at: new Date().toISOString() } }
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
    <form onSubmit={submit} className="nexus-auth-form">
      {mode === "register" && (
        <label className="nexus-auth-field">
          <UserRound size={23} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="nexus-auth-field-label">Username</span>
            <input className="nexus-auth-input" value={username} onChange={event => setUsername(event.target.value)}
              minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required placeholder="Pilih username unik untuk kamu"
              autoComplete="username" />
          </span>
        </label>
      )}
      <label className="nexus-auth-field">
        <Mail size={23} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="nexus-auth-field-label">Email</span>
          <input className="nexus-auth-input" type="email" value={email} onChange={event => setEmail(event.target.value)}
            required placeholder="Gunakan email yang aktif" autoComplete="email" />
        </span>
      </label>
      <div className="nexus-auth-field">
        <LockKeyhole size={23} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <label htmlFor="nexus-password" className="nexus-auth-field-label">Password</label>
          <input id="nexus-password" className="nexus-auth-input" type={showPassword ? "text" : "password"} value={password}
            onChange={event => setPassword(event.target.value)} minLength={8} required
            placeholder="Minimal 8 karakter"
            autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </span>
        <button type="button" className="nexus-auth-eye" onClick={() => setShowPassword(value => !value)}
          aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}>
          {showPassword ? <EyeOff size={21} /> : <Eye size={21} />}
        </button>
      </div>
      {mode === "register" && (
        <div className="nexus-auth-field">
          <LockKeyhole size={23} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <label htmlFor="nexus-password-confirm" className="nexus-auth-field-label">Konfirmasi Password</label>
            <input id="nexus-password-confirm" className="nexus-auth-input" type={showConfirm ? "text" : "password"} value={passwordConfirm}
              onChange={event => setPasswordConfirm(event.target.value)} minLength={8} required
              placeholder="Masukkan kembali password" autoComplete="new-password" />
          </span>
          <button type="button" className="nexus-auth-eye" onClick={() => setShowConfirm(value => !value)}
            aria-label={showConfirm ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}>
            {showConfirm ? <EyeOff size={21} /> : <Eye size={21} />}
          </button>
        </div>
      )}
      {mode === "register" && (
        <label className="nexus-auth-consent">
          <input type="checkbox" checked={agreed} onChange={event => setAgreed(event.target.checked)} required />
          <span>Saya setuju dengan <Link href="/terms">Syarat &amp; Ketentuan</Link> dan <Link href="/privacy">Kebijakan Privasi</Link>.</span>
        </label>
      )}
      {mode === "login" && (
        <div className="text-right">
          <button type="button" onClick={sendPasswordReset} disabled={busy} className="nexus-auth-link">
            Lupa password? Kirim tautan reset
          </button>
        </div>
      )}
      {error && <p role="alert" className="nexus-auth-alert">{error}</p>}
      {notice && <p role="status" className="nexus-auth-notice">{notice}</p>}
      <button className="nexus-auth-primary" disabled={busy}>
        {busy ? "Memproses..." : mode === "login" ? "Masuk Sekarang" : "Daftar Sekarang"}
        <span aria-hidden="true">›</span>
        {mode === "register" ? <UserRoundPlus size={20} aria-hidden="true" /> : null}
      </button>
      <div className="nexus-auth-divider"><span>atau</span></div>
      <button type="button" onClick={googleSignIn} disabled={busy} className="nexus-auth-google">
        <span className="nexus-google-g" aria-hidden="true">G</span>
        {mode === "login" ? "Masuk dengan Google" : "Daftar dengan Google"}
        <span className="ml-auto text-xl" aria-hidden="true">›</span>
      </button>
      <p className="nexus-auth-switch">
        {mode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
        <Link href={mode === "login" ? "/register" : "/login"}>
          {mode === "login" ? "Daftar di sini" : "Masuk di sini"}
        </Link>
      </p>
    </form>
  );
}
