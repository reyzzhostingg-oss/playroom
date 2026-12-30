# Android APK build

NEXUS CHAT is currently a Next.js server-rendered web app. The Android package uses Capacitor as a native WebView shell and loads the deployed HTTPS website so that Next.js API routes and Supabase-backed features continue to work.

## Build APK

1. Deploy the `nexus-chat-foundation` branch to Vercel and confirm its HTTPS URL opens the current NEXUS CHAT build.
2. Open **GitHub → Actions → Build NEXUS CHAT Android APK → Run workflow**.
3. Enter that deployed HTTPS URL in `app_url`.
4. Wait for the workflow to finish, open its run, and download the `nexus-chat-android-debug` artifact.
5. Extract the ZIP. Install `app-debug.apk` on an Android device.

The workflow creates a debug APK. It is suitable for testing and direct installation, but it is not a Play Store release. A signed release APK/AAB requires a private signing key and protected GitHub secrets.

## Important

- The APK requires an internet connection because the app and its API are hosted on Vercel and Supabase.
- Use the actual deployed NEXUS CHAT URL, not a temporary preview that may expire.
- Google Sign-In requires the correct Supabase OAuth callback and Android/package configuration.
- This wrapper does not turn the existing website into a complete offline-native app. Native push notifications, background calling, and offline support require separate Android integration.
