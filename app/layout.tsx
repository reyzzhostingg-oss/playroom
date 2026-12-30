import type { Metadata, Viewport } from "next";
import "./globals.css";
import NexusShell from "@/components/nexus-shell";

export const metadata: Metadata = {
  title: "NEXUS CHAT — Connect. Play. Belong.",
  description: "Tempat ngobrol, main bareng, dan membangun komunitas.",
  applicationName: "NEXUS CHAT",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/nexus-chat-icon.svg", shortcut: "/nexus-chat-icon.svg", apple: "/nexus-chat-icon.svg" },
  appleWebApp: { capable: true, title: "NEXUS CHAT", statusBarStyle: "black-translucent" }
};

export const viewport: Viewport = {
  themeColor: "#090319",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body><NexusShell>{children}</NexusShell></body></html>;
}
