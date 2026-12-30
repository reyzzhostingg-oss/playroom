import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
export default function LoginPage() {
  return <main className="grid min-h-screen place-items-center bg-[#f7f7f4] px-5 py-10"><section className="brutal-card w-full max-w-md bg-white p-7 sm:p-9">
    <Link href="/" className="text-sm font-black text-[#9747FF]">← NEXUS CHAT</Link><p className="mt-8 text-xs font-black tracking-[.2em] text-[#9747FF]">WELCOME BACK</p><h1 className="mt-2 text-4xl font-black tracking-tight">Masuk akun.</h1><p className="mb-7 mt-2 text-sm text-zinc-600">Lanjutkan obrolan dan permainanmu.</p><AuthForm mode="login" />
  </section></main>;
}
