# NEXUS CHAT — Tempered Glass Edition

Flutter Android app foundation for NEXUS CHAT.

## Current implementation
- Flutter app shell and dark tempered-glass theme.
- Supabase initialization via build-time defines.
- Email/password sign-in, registration, password reset and sign-out.
- Modular feature entry points for Chats, Friends, Arcade, Stories and Profile.

## Build
```bash
flutter pub get
flutter analyze
flutter test
flutter build apk --release --dart-define=SUPABASE_URL=https://YOUR_PROJECT.supabase.co --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Never commit Supabase secrets. A mobile client may contain only a publishable/anon key, never a service-role/secret key. Backend features require reviewed schema migrations, RLS policies and service configuration.
See [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).
