# NEXUS CHAT — Tempered Glass Edition

Flutter Android app for NEXUS CHAT with a premium dark-glass interface.

## Implemented in this branch

- Dark glass UI foundation with reusable backdrop and glass-surface widgets.
- Supabase initialization using a publishable client key.
- Email/password sign-in, registration, password reset, and sign-out.
- Google OAuth entry point with Android deep-link callback.
- Username search, friend requests, accepting/declining requests, and direct chat entry.
- Editable public profile: username, display name, and bio.
- Text stories with 24-hour expiry and deletion of your own stories.
- Multiplayer board-game room creation and join flow for UNO, Chess, Ludo, and Snakes & Ladders.

## Build

Run: flutter pub get, dart format lib test, flutter analyze, flutter test, flutter build apk --release.

The GitHub Actions workflow on nexus-chat-tempered-glass performs these checks and uploads an APK artifact if the pipeline passes.

## Supabase configuration

The app uses the existing Supabase project with the URL and publishable key configured in lib/main.dart. A mobile client may contain only a publishable/anon key; never place a service-role or secret key in the app.

For Google OAuth:
1. Enable Google under Supabase Authentication → Providers and configure the Google OAuth client credentials.
2. Add com.nexuschat.nexus_chat://login-callback to the Supabase Authentication → URL Configuration → Redirect URLs allowlist.
3. In Google Cloud OAuth settings, use the Supabase callback URL shown in the provider configuration as the authorized redirect URI.

Google OAuth cannot complete until the provider credentials and redirect allowlist have been configured in the Supabase dashboard.

## Scope that is still under development

The board-game rooms are connected, but the playable boards/game engines are not yet complete. Photo/video story upload, full media transfer, group/channel management, polls, push notifications, WebRTC calls, complete admin moderation, and automated integration tests remain unfinished.

Review docs/IMPLEMENTATION_STATUS.md before treating this branch as production-ready.
