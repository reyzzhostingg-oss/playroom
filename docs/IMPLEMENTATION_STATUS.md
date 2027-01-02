# NEXUS CHAT — Implementation status

This file separates implemented flows from planned features. It is not a release-completion claim.

## Implemented in the branch

- [x] Flutter modular project foundation and Android CI workflow.
- [x] Dark Tempered Glass design system: gradient backdrop, reusable translucent surfaces, navigation, input/button styling.
- [x] Supabase initialization using the project URL and a publishable client key.
- [x] Email/password registration and sign-in, reset-password request, auth-state gate, and sign-out.
- [x] Google OAuth entry point and Android callback intent filter. Provider credentials and redirect allowlist still require dashboard setup.
- [x] Basic private conversation list and text message send/read using the existing Supabase tables; messages are in the Realtime publication.
- [x] Username search and friend request sending, incoming request accept/reject, and direct-conversation opening after friendship.
- [x] Profile create/update for username, display name, and bio.
- [x] Text-only stories, expiry after 24 hours, story list, and deleting one's own story.
- [x] Public game room creation/join flow and lobby/player list for UNO, Chess, Ludo, and Snakes & Ladders.

## Partially implemented

- [ ] Chat: current UI supports text send/read only. Reactions, reply, forward, edit, delete, pin, read receipts, typing, presence, archive, mute, block/report, and media transfers are not implemented.
- [ ] Friends: basic request/list flow works against current tables. RLS currently permits broader participant updates than the app's receiver-only UI intends; this needs a server-side policy correction before production release.
- [ ] Stories: text stories only. Photo/video picking, Storage upload, privacy controls, views, and reactions are not implemented.
- [ ] Arcade: room creation/join/lobby is implemented; playable board/game engines, matchmaking, bots, scoreboards, and turn sync are not complete.
- [ ] Google login: client button/callback exists, but Google provider credentials and redirect URL must be configured in Supabase Auth.
- [ ] Profile: text profile editing only. Avatar, cover image, privacy and account controls are not implemented.

## Not implemented

- [ ] Group/channel create, management, roles, posting and moderation UI.
- [ ] Poll creation, voting interface, and live results.
- [ ] Auto-reply editor, scheduling and rule management UI.
- [ ] Voice/video calling: WebRTC client, signaling UI, device permissions, TURN and call notifications.
- [ ] FCM registration and push notifications/preferences.
- [ ] Streak and achievement screens.
- [ ] Full settings, account security, privacy and language controls.
- [ ] Admin control center, complete server-enforced RBAC, reports and audit workflows.
- [ ] Complete backend security review and correction of existing SECURITY DEFINER/RLS findings.
- [ ] Storage policies for file uploads and media delivery.
- [ ] Integration/end-to-end tests and verified release APK.

## Verification

- GitHub Actions is configured to run dart format, flutter analyze, flutter test, and flutter build apk --release on branch pushes.
- A branch commit has triggered the Android build workflow. Do not treat the app as release-ready until the latest workflow is green and the APK artifact is present.
- The local execution container does not have Flutter or Dart installed, so verification must come from the hosted build runner.
