import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "NEXUS CHAT — Connect. Play. Belong.",
  description: "Tempat ngobrol, main bareng, dan membangun komunitas.",
  applicationName: "NEXUS CHAT"
};
export const viewport: Viewport = { themeColor: "#171717", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
