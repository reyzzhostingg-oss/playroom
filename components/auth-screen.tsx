import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthForm } from "@/components/auth-form";

type AuthMode = "login" | "register";

export default function AuthScreen({ mode }: { mode: AuthMode }) {
  const isRegister = mode === "register";
  return (
    <main className="nexus-auth-screen">
      <div className="nexus-auth-corner nexus-auth-corner-top" aria-hidden="true" />
      <div className="nexus-auth-corner nexus-auth-corner-bottom" aria-hidden="true" />
      <div className="nexus-auth-wrap">
        <Link href="/" aria-label="Kembali ke halaman utama" className="nexus-auth-back">
          <ArrowLeft size={23} />
        </Link>
        <header className="nexus-auth-heading">
          <p className="nexus-auth-kicker">WELCOME TO YOUR SOCIAL SPACE</p>
          <h1>{isRegister ? <>Daftar <span>Akun</span></> : <>Masuk <span>Akun</span></>}</h1>
          <p>{isRegister ? "Buat akun baru untuk bergabung di Nexus Chat!" : "Masuk dan lanjutkan chat, game, dan cerita bersama teman."}</p>
        </header>

        <div className="nexus-auth-art">
          <Image src="/nexus-mascot.svg" alt="Maskot NEXUS CHAT dengan headset ungu" width={260} height={180} priority className="nexus-auth-mascot" />
          <div className="nexus-auth-brand">
            <Image src="/nexus-chat-icon.svg" alt="Logo NEXUS CHAT" width={104} height={104} priority />
            <strong>NEXUS <span>CHAT</span></strong>
            <small>Chat · Play · Connect · Together!</small>
            <i aria-hidden="true" />
          </div>
        </div>

        <section className="nexus-auth-card">
          <AuthForm mode={mode} />
        </section>
        <p className="nexus-auth-footnote">NEXUS CHAT <span>•</span> Connect. Play. Belong.</p>
      </div>
    </main>
  );
}
