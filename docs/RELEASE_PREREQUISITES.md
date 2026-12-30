# NEXUS CHAT — Prasyarat Rilis

Dokumen ini berisi konfigurasi eksternal yang tidak bisa dibuat otomatis dari repository. Jangan menaruh secret di kode, commit, atau chat.

## Environment Vercel

Atur melalui **Vercel → Project → Settings → Environment Variables**:

| Variable | Kegunaan | Wajib |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase | Ya |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Kunci publishable Supabase untuk client | Ya |
| `OPENAI_API_KEY` | Mengaktifkan balasan Nexus AI | Ya, agar AI aktif |
| `OPENAI_MODEL` | Mengganti model AI; default `gpt-6.2-sol` dengan reasoning medium | Tidak |
| `TURN_URLS` | URL server TURN, pisahkan beberapa URL dengan koma | Disarankan untuk panggilan lintas jaringan |
| `TURN_SHARED_SECRET` | Secret server TURN untuk kredensial sementara | Jika TURN dipakai |
| `TURN_TTL_SECONDS` | Masa berlaku kredensial TURN; default 3600 | Tidak |\n| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Kunci publik VAPID untuk pendaftaran browser push | Jika push diaktifkan |

**Penting:** Jangan memberi prefix `NEXT_PUBLIC_` pada API key atau secret. Jangan pernah mengirim nilai secret melalui chat. Setelah mengubah environment, buat deployment baru agar konfigurasi diterapkan.

## Push notification

Agar pengiriman push benar-benar berjalan, gunakan satu pasangan VAPID yang sama pada web dan Supabase Edge Function:

- Vercel environment: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` berisi public key.
- Supabase Edge Function secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `VAPID_SUBJECT`.
- `VAPID_PUBLIC_KEY` harus sama dengan `NEXT_PUBLIC_VAPID_PUBLIC_KEY`. `VAPID_SUBJECT` berupa alamat kontak HTTPS atau mailto yang dikelola pemilik aplikasi.
- Jangan pernah menaruh private key di variabel `NEXT_PUBLIC_*`, kode client, repository, atau chat.

Tanpa ketiga secret Edge Function, perangkat mungkin dapat menyimpan subscription, tetapi server tidak dapat mengirim push notification.

## Google Sign-In

1. Di Supabase Dashboard, buka **Authentication → Providers → Google**.
2. Aktifkan Google dan masukkan OAuth Client ID serta Client Secret milik project.
3. Gunakan callback Supabase berikut pada konfigurasi OAuth provider:
   `https://xyizqwkikuccmzodywhk.supabase.co/auth/v1/callback`
4. Pastikan URL aplikasi dan `/auth/callback` masuk ke daftar redirect URL yang diizinkan di Supabase Auth.

Email/password tetap dapat digunakan terpisah dari Google Sign-In.

## Perlindungan akun

Di Supabase Dashboard, buka pengaturan Auth/Password Security dan aktifkan **Leaked Password Protection**. Fitur ini memeriksa password terhadap daftar password yang diketahui telah bocor.

## Gerbang QA sebelum APK

- Jalankan CI: TypeScript, unit test, ESLint, pemeriksaan Edge Functions, production build, dan smoke test seluruh route statis.
- Uji dengan akun uji terpisah: daftar, verifikasi email, login Google, reset password, chat, grup, media, Story, misi, achievement, leaderboard, panggilan, dan setiap game.
- Uji akses negatif: akun tanpa role tidak boleh membuka endpoint admin; anggota tidak boleh membaca kartu UNO privat milik pemain lain.
- Uji panggilan suara/video pada dua perangkat dan jaringan berbeda. STUN saja tidak menjamin koneksi di semua jaringan; konfigurasi TURN perlu diuji.
- Pastikan Nexus AI membalas setelah `OPENAI_API_KEY` dipasang.\n- Uji push notification setelah VAPID public key dan Edge Function secrets terpasang.
- Pastikan URL production yang dimasukkan ke `NEXUS_WEB_URL` dapat diakses pengguna tanpa Vercel SSO/Deployment Protection. Jangan mematikan proteksi deployment tanpa memastikan domain production yang aman dan memang ditujukan untuk publik.\n- APK hanya boleh dibuat setelah seluruh tes di atas lulus. APK Capacitor saat ini merupakan pembungkus website dan membutuhkan koneksi internet; aplikasi tidak berfungsi offline sebagai native app.
