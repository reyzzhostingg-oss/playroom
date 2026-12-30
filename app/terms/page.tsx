import Link from "next/link";

export default function TermsPage() {
  return <main className="nexus-auth-screen"><div className="nexus-auth-wrap">
    <Link href="/register" className="nexus-auth-back" aria-label="Kembali ke pendaftaran">←</Link>
    <header className="nexus-auth-heading"><p className="nexus-auth-kicker">NEXUS CHAT</p><h1>Syarat &amp; <span>Ketentuan</span></h1><p>Aturan dasar penggunaan ruang sosial NEXUS CHAT.</p></header>
    <article className="nexus-auth-card mt-6 space-y-5 text-sm leading-7 text-violet-100">
      <p className="text-xs font-black tracking-widest text-fuchsia-300">DRAF KETENTUAN · VERSI 1</p>
      <section><h2 className="font-black text-white">1. Akun dan keamanan</h2><p>Beri informasi akun yang benar, jaga kerahasiaan password, dan segera amankan akun apabila kamu merasa orang lain mengaksesnya.</p></section>
      <section><h2 className="font-black text-white">2. Perilaku pengguna</h2><p>Hormati pengguna lain. Jangan gunakan layanan untuk mengirim ancaman, melakukan penipuan, menyebarkan malware, mengganggu layanan, atau membagikan konten yang melanggar hukum.</p></section>
      <section><h2 className="font-black text-white">3. Pesan dan konten</h2><p>Kamu bertanggung jawab atas teks, foto, video, file, story, dan konten lain yang kamu kirim. Bagikan konten pribadi hanya kepada orang yang kamu percaya.</p></section>
      <section><h2 className="font-black text-white">4. Fitur sosial dan permainan</h2><p>Gunakan grup, channel, panggilan, dan mini-games dengan sportif. Pemilik ruang dan admin dapat mengelola ruang sesuai izin yang diberikan aplikasi.</p></section>
      <section><h2 className="font-black text-white">5. Perubahan layanan</h2><p>Fitur dapat diperbaiki atau diubah untuk menjaga keamanan dan kualitas layanan. Perubahan penting pada ketentuan perlu ditampilkan sebelum persetujuan baru diminta.</p></section>
      <p className="border-t border-violet-500/30 pt-4 text-xs text-violet-300">Halaman ini adalah draf produk. Pengelola NEXUS CHAT perlu meninjau dan melengkapi ketentuan resmi serta kontak pengelola sebelum peluncuran publik.</p>
      <Link href="/register" className="inline-flex rounded-xl border border-fuchsia-400 bg-violet-800 px-4 py-2 font-black text-white">Kembali ke daftar akun</Link>
    </article>
  </div></main>;
}
