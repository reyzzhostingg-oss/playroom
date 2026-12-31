import Link from "next/link";

export default function PrivacyPage() {
  return <main className="nexus-auth-screen"><div className="nexus-auth-wrap">
    <Link href="/register" className="nexus-auth-back" aria-label="Kembali ke pendaftaran">←</Link>
    <header className="nexus-auth-heading"><p className="nexus-auth-kicker">NEXUS CHAT</p><h1>Kebijakan <span>Privasi</span></h1><p>Ringkasan data yang digunakan untuk menjalankan akun dan fitur sosial.</p></header>
    <article className="nexus-auth-card mt-6 space-y-5 text-sm leading-7 text-violet-100">
      <p className="text-xs font-black tracking-widest text-fuchsia-300">DRAF PRIVASI · VERSI 1</p>
      <section><h2 className="font-black text-white">1. Data akun</h2><p>Aplikasi memproses email untuk autentikasi serta username, nama tampilan, avatar, dan bio untuk menampilkan profil.</p></section>
      <section><h2 className="font-black text-white">2. Konten dan aktivitas</h2><p>Pesan, lampiran, story, daftar teman, keanggotaan grup, panggilan, polling, aktivitas permainan, serta progres XP dapat disimpan agar fitur terkait berjalan dan tersinkron.</p></section>
      <section><h2 className="font-black text-white">3. Penyimpanan layanan</h2><p>Data aplikasi dikelola melalui layanan backend NEXUS CHAT, termasuk Supabase untuk autentikasi, database, dan penyimpanan file. Akses data dibatasi berdasarkan akun dan izin ruang yang berlaku.</p></section>
      <section><h2 className="font-black text-white">4. Pilihan pengguna</h2><p>Gunakan pengaturan profil untuk memperbarui nama, bio, dan avatar. Jangan mengunggah password, alamat rumah, dokumen identitas, atau informasi sensitif ke bio maupun ruang publik.</p></section>
      <section><h2 className="font-black text-white">5. Perlindungan data</h2><p>Pengelola perlu menjaga konfigurasi keamanan, membatasi akses admin, serta menangani permintaan akses atau penghapusan data melalui saluran dukungan resmi yang akan diumumkan oleh pengelola.</p></section>
      <p className="border-t border-violet-500/30 pt-4 text-xs text-violet-300">Halaman ini adalah draf produk dan belum menjadi nasihat hukum atau pernyataan kepatuhan. Pengelola perlu melengkapi kontak privasi, tujuan pemrosesan, masa retensi, dan prosedur permintaan data sebelum peluncuran publik.</p>
      <Link href="/register" className="inline-flex rounded-xl border border-fuchsia-400 bg-violet-800 px-4 py-2 font-black text-white">Kembali ke daftar akun</Link>
    </article>
  </div></main>;
}
