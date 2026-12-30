import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nexuschat.app',
  appName: 'NEXUS CHAT',
  webDir: 'www',
  server: {
    // APK loads the deployed Next.js app; API routes and Supabase remain online.
    // Set NEXUS_WEB_URL in the GitHub Actions workflow before building.
    url: process.env.NEXUS_WEB_URL || 'https://playroom-eta.vercel.app',
    cleartext: false,
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#171717',
  },
};

export default config;
