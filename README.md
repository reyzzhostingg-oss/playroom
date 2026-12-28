# PLAYROOM Web Starter

Landing page responsif PLAYROOM dengan modal login/daftar, struktur modular, dan endpoint AI untuk Vercel.

## Deploy dari Android
1. Upload seluruh isi folder ini ke root repository GitHub (bukan file ZIP-nya).
2. Import repository ke Vercel. Framework preset: Other.
3. Untuk AI: Vercel Project → Settings → Environment Variables:
   - OPENAI_API_KEY = Secret API key OpenAI
   - OPENAI_MODEL = gpt-4.1-mini (opsional)
4. Redeploy setelah menambah environment variable.
5. Endpoint AI tersedia di POST /api/chat dengan JSON { "message": "..." }.

## Mengaktifkan login/register sungguhan
1. Buat project di https://supabase.com/
2. Ambil Project URL dan anon/public key dari Project Settings → API.
3. Isi SUPABASE_URL dan SUPABASE_ANON_KEY di frontend/js/config.js.
4. Aktifkan Email provider di Authentication → Providers.
5. Atur URL website Vercel di Authentication → URL Configuration.

Anon key boleh digunakan di frontend dengan Row Level Security (RLS) yang benar. Jangan pernah menaruh service role key di frontend.

## Status
- Landing page, responsive layout, game showcase, modal login/daftar: tersedia.
- Auth UI: tersedia; autentikasi sungguhan memerlukan konfigurasi Supabase.
- Endpoint AI: tersedia; perlu OPENAI_API_KEY dan deployment Vercel.
- Game multiplayer, chat antar pemain, room, shop, leaderboard, turnamen, dan penyimpanan progres: belum diimplementasikan. Ini starter project, bukan game hub produksi.
