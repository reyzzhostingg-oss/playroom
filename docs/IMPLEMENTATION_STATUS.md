# NEXUS CHAT — Implementation status

This is an implementation inventory, not a claim that every requested product feature is complete.

## Implemented in the branch

- [x] Modular Flutter application and automated Android CI workflow.
- [x] Premium dark Tempered Glass theme, gradient/glow backdrop, reusable glass surfaces, styled inputs, cards, and navigation.
- [x] Supabase app initialization with a publishable client key only.
- [x] Email/password registration and sign-in, password-reset request, auth state handling, and sign-out.
- [x] Google OAuth launch and Android callback route. Google provider credentials and redirect allowlist still require Supabase dashboard setup.
- [x] Basic private/group conversation list and realtime text-message send/read.
- [x] Username search, friend requests, accept/reject, friend list, and opening direct conversations.
- [x] Editable username, display name, and bio.
- [x] Text stories, list, 24-hour expiry timestamp, and deleting own story.
- [x] Game-room creation/join/lobby for UNO, Chess, Ludo, and Snakes & Ladders.
- [x] Public community discovery, create/join/leave, member text posts.
- [x] Conversation polls: create choices, vote/update vote, and calculate results.
- [x] Auto-reply settings backed by existing auto-reply trigger and throttling logic.
- [x] Groups and channels: create group, create public channel, join channel, invite an existing friend as group owner, and open the conversation.
- [x] Notification inbox for rows already written to nexus_notifications, with mark-read and opening linked conversations.
- [x] Streak statistics and activity history read from the backend's mutual-chat streak trigger.
- [x] A previous release build was produced for commit db95a52; dart format, flutter analyze, flutter test, flutter build apk --release, and artifact upload all passed for that commit.

## Partially implemented

- [ ] Chat: only basic text send/read. Reactions, reply, forward, edit, pin, read receipts, typing, presence, archive, mute, block/report, media transfer and complete chat search are not implemented.
- [ ] Friends: basic list/request flow exists. Server-side RLS update policy is broader than the receiver-only UI, so it must be hardened before production.
- [ ] Stories: text-only. Photo/video picking, Storage upload, privacy, views and reactions are not implemented.
- [ ] Arcade: room/lobby only. Playable game engines, bots, matchmaking, turns, scores and synced game state are not complete.
- [ ] Groups/channels: create, join, invite and conversation entry are present; full role/permission management, channel moderation, channel announcement tools, and invite-link controls are not.
- [ ] Notifications: in-app inbox only. FCM registration, device tokens, push delivery and notification preferences are not configured.
- [ ] Google login: client OAuth entry exists; provider credentials and Supabase redirect URL must be configured in the dashboard.
- [ ] Profile: text fields only; avatar, cover image, privacy settings and profile status are not complete.
- [ ] Auto-reply: enable/message settings use the existing backend trigger; scheduling, custom rules and quiet hours are not implemented.

## Not implemented

- [ ] Voice/video calls: WebRTC, signaling, TURN, device permissions and call UI.
- [ ] FCM push service and per-category notification preferences.
- [ ] Streak protection and achievement catalogue/progress UI.
- [ ] Full settings for privacy, account security, language, appearance and media.
- [ ] Admin Control Center, moderation reports, audit logs and complete server-enforced RBAC.
- [ ] Media upload/download pipeline and Storage access policies.
- [ ] Complete database security review and correction of existing SECURITY DEFINER/RLS findings.
- [ ] Integration/end-to-end tests and real multi-user scenario tests.

## Verification status

- The last verified Android release build was commit db95a52. It passed formatting, analysis, widget tests, release APK build and artifact upload.
- Commits adding groups/channels, notifications and streak statistics require a fresh ARM64 CI run before their APK is considered verified.
- The local execution container does not have Flutter or Dart installed; hosted GitHub Actions is the verification environment.
