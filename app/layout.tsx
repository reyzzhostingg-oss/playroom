import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NEXUS CHAT — Connect. Play. Belong.",
  description: "Tempat ngobrol, main bareng, dan membangun komunitas.",
  applicationName: "NEXUS CHAT",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/nexus-chat-icon.svg",
    shortcut: "/nexus-chat-icon.svg",
    apple: "/nexus-chat-icon.svg"
  },
  appleWebApp: {
    capable: true,
    title: "NEXUS CHAT",
    statusBarStyle: "black-translucent"
  }
};

export const viewport: Viewport = {
  themeColor: "#171717",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
