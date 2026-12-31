# NEXUS CHAT V2 delivery phases

## Phase 1 — Foundation (current)
- Isolated native V2 workspace.
- Flutter UI shell and Neo-Brutalism primitives.
- NestJS API bootstrap, health endpoints, Prisma schema/migration.
- Render free development Blueprint.
- CI for Flutter and backend compilation.

## Phase 2 — Identity and API security
- Register/login, email verification and password reset.
- Argon2id, JWT access tokens, refresh-token rotation and session revocation.
- Google Sign-In integration after OAuth credentials are configured.
- RBAC and account recovery.

## Phase 3 — Messaging and realtime
- Friends, direct conversations, messages, attachments, receipts, typing and presence.
- Groups, roles, channels and polls.
- S3-compatible media adapter.

## Phase 4 — Notifications and social
- FCM device registration, delivery worker, retries, notification center and preferences.
- Stories, per-conversation streaks and gamification.

## Phase 5 — Games and calls
- Server-authoritative UNO, chess, Ludo and snakes & ladders.
- WebRTC signaling, STUN/TURN configuration and call lifecycle.

## Phase 6 — AI and Admin
- Server-side AI provider integration and usage limits.
- Next.js Super Admin Panel with audited RBAC operations.

## Phase 7 — Release
- Two-account/two-device testing.
- Security review and load/error handling.
- Signed Android release APK only after release QA is passed.

The phase list is a plan. Only Phase 1 items represented by code and passing CI may be reported as complete.