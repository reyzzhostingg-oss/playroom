# NEXUS CHAT Native V2

Flutter-native Android client + NestJS API + PostgreSQL + Redis-compatible Key Value + Next.js admin panel.

This folder is the isolated V2 implementation. It does not import or call Supabase and does not use WebView. The original web project at the repository root is left untouched.

## Current milestone
- Flutter app shell with Neo-Brutalism styling, Brutal Notch, and five-tab navigation.
- NestJS API bootstrap with liveness/readiness health endpoints.
- PostgreSQL Prisma schema and initial migration for accounts, sessions, device tokens, and notifications.
- Render Blueprint for a free development environment.
- CI for API build and Flutter analysis/tests.

The complete feature list is a roadmap, not a claim that all modules are already implemented. Authentication, chat, groups, games, WebRTC, FCM delivery, and the Admin Panel still need implementation and real QA.

## Local development

### API
1. Copy `backend_api/.env.example` to `backend_api/.env`.
2. Set `DATABASE_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`.
3. From `backend_api`: `npm install`, `npx prisma generate`, `npx prisma migrate deploy`, `npm run start:dev`.
4. Health endpoint: `GET /api/v1/health`; readiness: `GET /api/v1/health/ready`.

### Flutter
1. Install Flutter stable.
2. From `mobile_app`: `flutter pub get`, `flutter analyze`, `flutter test`.
3. Set the API base URL with `--dart-define=NEXUS_API_BASE_URL=https://YOUR-API.onrender.com`.

## Render
The included `render.yaml` provisions a free development API, PostgreSQL, and Key Value. Render Free web services sleep after 15 minutes idle; Free Postgres expires after 30 days; Free Key Value is in-memory and can lose data on restart. This setup is for development/QA only, not production.

FCM, S3-compatible media storage, AI provider credentials, and a reliable TURN service require provider-side configuration. Put secrets in Render environment variables, never in Flutter or Git.