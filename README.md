# NEXUS CHAT

NEXUS CHAT is being migrated from the original PLAYROOM starter into a full-stack social messaging platform. Existing starter assets and the original Supabase project are being preserved while the new Next.js App Router application is added.

## Current implementation checkpoint

- Next.js App Router + TypeScript foundation.
- Tailwind CSS v4 setup and Bold Neobrutalism design tokens.
- Supabase browser and server clients using cookie-based SSR sessions.
- Email/password sign-up and sign-in.
- Existing nexus_profiles, nexus_conversations, nexus_members, and nexus_messages tables reused.
- Authenticated profile API.
- Authenticated chat room list/create API.
- Authenticated message read/send API.
- Realtime message INSERT subscription in the chat page.
- Google OAuth entry point and PKCE callback route (Google provider credentials must be enabled in Supabase Auth).
- Authenticated friend request, accept/reject, and accepted-friend listing API.
- Friends page wired to the friend request API.
- Nexus Arcade public/private lobby creation, invite-code joining, room participant RLS, and Realtime lobby view for the four supported game keys.
- Eight private Storage buckets with owner/member-scoped RLS.
- Browser-direct upload helper for private Storage, avoiding large media uploads through the Vercel function body.

## Local setup

1. Use Node.js 20.9 or newer.
2. Copy .env.example to .env.local.
3. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
4. Install packages with npm install.
5. Run npm run dev.

## Environment variables

See .env.example. Never expose Supabase service-role keys or provider secrets through NEXT_PUBLIC_*.

## Existing database

The project currently reuses the connected Supabase project playroom-db (Postgres 17, Singapore). Its existing nexus_* tables and RLS policies were inspected before integration. This checkpoint does not drop or rename existing tables.

The Auth trigger on_auth_user_created_nexus creates a Nexus profile for new Auth users. Email verification behavior depends on the Supabase Auth provider configuration.

## API checkpoint

- GET/PATCH /api/profile
- GET/POST /api/chats
- GET/POST /api/chats/[id]/messages

All routes verify the signed-in user with Supabase Auth and rely on RLS for row-level authorization.

## Not yet complete

UNO, Chess, Ludo, and Snakes & Ladders playable rules/turn engines; full friend lifecycle and blocking; groups/communities; stories; XP and missions; AI; notifications; tournaments; LiveKit calls; admin controls; media metadata lifecycle; comprehensive tests and deployment validation. The current Arcade milestone is a room/lobby foundation, not completed playable games. These must not be represented as production-ready until implemented and tested.

## Preserved legacy starter

The original PLAYROOM assets and api/chat.js are intentionally retained during migration. They can be retired only after the equivalent NEXUS features are implemented and verified.
