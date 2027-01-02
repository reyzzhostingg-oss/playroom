# NEXUS CHAT — Tempered Glass Edition

A modular Flutter Android social app with a premium dark glass visual system and Supabase backend.

## Current working flows

- Email/password authentication, password reset, and Google OAuth entry point.
- Direct text conversations with realtime message updates.
- Username search, friend requests, and friendship list.
- Editable user profile (username, display name, bio).
- Text stories with 24-hour expiry.
- UNO, Chess, Ludo, and Snakes & Ladders room/lobby creation and joining.
- Public communities with member posts.
- Conversation polls with voting and result counts.
- Auto-reply enable/message settings.
- Group and public-channel creation, joining, group friend invites, and conversation entry.
- In-app notification inbox and mark-as-read behavior.
- Mutual-chat streak statistics and activity history.

## Build and verify

```bash
flutter pub get
dart format lib test
flutter analyze
flutter test
flutter build apk --release --target-platform android-arm64
```

GitHub Actions runs the same checks and uploads an artifact named `nexus-chat-release-apk` when the workflow succeeds.

## Supabase and Google OAuth

The app uses the existing Supabase project URL and publishable key configured in `lib/main.dart`. Only a publishable/anon key may be included in a mobile app; never add a service-role or secret key.

To enable Google sign-in:
1. Enable the Google provider in Supabase Authentication and configure OAuth client credentials.
2. Add `com.nexuschat.nexus_chat://login-callback` to the Supabase redirect URL allowlist.
3. Configure the authorized redirect URI shown by Supabase in the Google OAuth provider settings.

## Important unfinished scope

This is not yet a complete WhatsApp-equivalent release. The room/lobby feature does not contain playable game engines. Media upload, complete chat controls, WebRTC calling, FCM push delivery, streaks, comprehensive settings, admin moderation, and production security hardening are still under development. Review `docs/IMPLEMENTATION_STATUS.md`.

## Security

- The client uses a publishable key only.
- Database schema and policies have been inspected, but the existing RLS/SECURITY DEFINER warnings still need a complete security remediation before production use.
