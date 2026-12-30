import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  const { data: profile } = await supabase.from("nexus_profiles").select("username,display_name,avatar_url,bio").eq("id", user.id).maybeSingle();
  const name = profile?.display_name || profile?.username || user.email?.split("@")[0] || "Nexus User";
  return <main className="min-h-screen bg-[#f7f7f4]">
    <header className="border-b-2 border-black bg-white px-5 py-5"><div className="mx-auto flex max-w-6xl items-center justify-between"><Link href="/" className="text-xl font-black">NEXUS CHAT<span className="text-[#9747FF]">.</span></Link><form action="/auth/signout" method="post"><button className="rounded-xl border-2 border-black px-4 py-2 text-sm font-extrabold">Keluar</button></form></div></header>
    <section className="mx-auto max-w-6xl px-5 py-10"><div className="brutal-card bg-[#FFE14A] p-7"><p className="text-xs font-black tracking-[.2em]">YOUR NEXUS SPACE</p><h1 className="mt-2 text-4xl font-black">Halo, {name}!</h1><p className="mt-2 text-sm">Akun berhasil terautentikasi. Ini fondasi dashboard NEXUS CHAT.</p></div>
      <div className="mt-8 grid gap-5 md:grid-cols-3 xl:grid-cols-4"><Link href="/progress" className="brutal-card bg-[#FFE14A] p-6 transition hover:-translate-y-1"><span className="text-3xl">🏆</span><h2 className="mt-4 text-2xl font-black">XP & Level</h2><p className="mt-2 text-sm">Lihat level dan riwayat pengalaman.</p></Link><Link href="/stories" className="brutal-card bg-[#397BFF] p-6 text-white transition hover:-translate-y-1"><span className="text-3xl">📸</span><h2 className="mt-4 text-2xl font-black">Stories</h2><p className="mt-2 text-sm">Bagikan foto dan video 24 jam.</p></Link><Link href="/notifications" className="brutal-card bg-[#FF5CA8] p-6 transition hover:-translate-y-1"><span className="text-3xl">🔔</span><h2 className="mt-4 text-2xl font-black">Notifikasi</h2><p className="mt-2 text-sm">Lihat pembaruan dan tandai sudah dibaca.</p></Link><Link href="/achievements" className="brutal-card bg-[#FF5CA8] p-6 transition hover:-translate-y-1"><span className="text-3xl">🎖️</span><h2 className="mt-4 text-2xl font-black">Achievement</h2><p className="mt-2 text-sm">Kumpulkan badge dari aktivitasmu.</p></Link><Link href="/missions" className="brutal-card bg-[#9747FF] p-6 text-white transition hover:-translate-y-1"><span className="text-3xl">🎯</span><h2 className="mt-4 text-2xl font-black">Daily Missions</h2><p className="mt-2 text-sm">Selesaikan misi dan klaim hadiah XP.</p></Link><Link href="/chat" className="brutal-card bg-white p-6 transition hover:-translate-y-1"><span className="text-3xl">💬</span><h2 className="mt-4 text-2xl font-black">Pesan</h2><p className="mt-2 text-sm text-zinc-600">Mulai percakapan dan sinkronkan pesan.</p></Link>
      <Link href="/arcade" className="brutal-card bg-[#B8F34A] p-6 transition hover:-translate-y-1"><span className="text-3xl">🎮</span><h2 className="mt-4 text-2xl font-black">Nexus Arcade</h2><p className="mt-2 text-sm">UNO · Chess · Ludo · Snakes & Ladders</p><p className="mt-3 text-xs font-bold">Buat lobby dan undang teman.</p></Link></div>
    </section>
  </main>;
}
