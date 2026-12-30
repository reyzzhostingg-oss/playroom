import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  let message = "NEXUS CHAT sedang dalam pemeliharaan.";
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("nexus_maintenance_status");
    if (data?.message) message = data.message;
  } catch {
    // Keep the safe default message when the database status is unavailable.
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#171717] p-5 text-white">
      <section className="brutal-card w-full max-w-xl border-white bg-[#FFE14A] p-7 text-black sm:p-10">
        <p className="text-xs font-black tracking-[.25em]">NEXUS CHAT · SYSTEM NOTICE</p>
        <div className="mt-6 grid size-20 place-items-center rounded-2xl border-2 border-black bg-white text-4xl shadow-[4px_4px_0_0_#171717]">🛠️</div>
        <h1 className="mt-6 text-4xl font-black sm:text-5xl">Sedang Maintenance</h1>
        <p className="mt-4 text-base font-bold">{message}</p>
        <p className="mt-3 text-sm">Halaman dan layanan akan tersedia kembali setelah pemeliharaan dinonaktifkan oleh admin.</p>
        <Link href="/login" className="mt-7 inline-flex rounded-xl border-2 border-black bg-[#9747FF] px-5 py-3 text-sm font-black text-white shadow-[3px_3px_0_0_#171717]">Kembali ke Login</Link>
      </section>
    </main>
  );
}
