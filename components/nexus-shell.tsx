"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  UserRound, MessageCircle, UsersRound, Megaphone, Gamepad2, CirclePlus,
  Settings, Flame, Trophy, Sparkles, Bell, Home, Crown, ChartNoAxesCombined,
  Search, Plus
} from "lucide-react";

const items = [
  { href: "/profile", label: "Profil", icon: UserRound },
  { href: "/chat", label: "Chat", icon: MessageCircle },
  { href: "/friends", label: "Teman", icon: UsersRound },
  { href: "/communities", label: "Grup", icon: UsersRound },
  { href: "/channels", label: "Channel", icon: Megaphone },
  { href: "/arcade", label: "Game", icon: Gamepad2 },
  { href: "/stories", label: "Stories", icon: CirclePlus },
  { href: "/missions", label: "Daily Missions", icon: Flame },
  { href: "/achievements", label: "Achievement", icon: Trophy },
  { href: "/progress", label: "XP & Level", icon: ChartNoAxesCombined },
  { href: "/ai", label: "Nexus AI", icon: Sparkles },
  { href: "/notifications", label: "Notifikasi", icon: Bell },
  { href: "/settings", label: "Pengaturan", icon: Settings }
];

const appRoots = [
  "/dashboard", "/profile", "/chat", "/friends", "/communities", "/channels",
  "/arcade", "/stories", "/missions", "/achievements", "/progress", "/ai",
  "/notifications", "/settings", "/calls", "/tournaments", "/admin"
];

export default function NexusShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const enabled = appRoots.some(root => pathname === root || pathname.startsWith(root + "/"));
  if (!enabled) return <>{children}</>;

  const mobileItems = [
    { href: "/dashboard", label: "Beranda", icon: Home, featured: false },
    { href: "/arcade", label: "Game", icon: Gamepad2, featured: false },
    { href: "/stories", label: "Buat Story", icon: Plus, featured: true },
    { href: "/notifications", label: "Notifikasi", icon: Bell, featured: false },
    { href: "/profile", label: "Profil", icon: UserRound, featured: false }
  ];

  return (
    <div className="nexus-layout">
      <aside className="nexus-sidebar">
        <Link href="/dashboard" className="nexus-brand" aria-label="NEXUS CHAT home">
          <span className="nexus-brand-mark">N</span>
          <span className="nexus-brand-name">NEXUS <b>CHAT</b></span>
        </Link>
        <nav className="nexus-nav" aria-label="Navigasi utama">
          {items.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return <Link key={href} href={href} className={`nexus-nav-link ${active ? "active" : ""}`}>
              <Icon size={21} strokeWidth={2.6} /><span>{label}</span>
            </Link>;
          })}
        </nav>
        <div className="nexus-premium">
          <div className="nexus-premium-title"><Crown size={21} fill="#ffe14a" /> NEXUS PREMIUM</div>
          <p>Fitur premium untuk pengalaman lebih lengkap.</p>
          <Link href="/settings">Lihat fitur <span>→</span></Link>
        </div>
      </aside>
      <div className="nexus-main">
        <header className="nexus-topbar">
          <Link href="/dashboard" className="nexus-topbar-title">
            <span className="nexus-live-dot" />
            <span>NEXUS CHAT <small className="ml-2 hidden font-semibold tracking-normal text-violet-300 sm:inline">Chat · Play · Connect · Together!</small></span>
          </Link>
          <div className="nexus-topbar-actions">
            <Link href="/friends" className="nexus-icon-button" aria-label="Cari teman"><Search size={21} /></Link>
            <Link href="/notifications" className="nexus-icon-button" aria-label="Notifikasi"><Bell size={21} /></Link>
            <Link href="/dashboard" className="nexus-icon-button" aria-label="Beranda"><Home size={21} /></Link>
          </div>
        </header>
        <div className="nexus-page-content">{children}</div>
      </div>
      <nav className="nexus-mobile-nav" aria-label="Navigasi bawah">
        {mobileItems.map(({ href, label, icon: Icon, featured }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return <Link key={href} href={href} aria-label={label}
            className={featured ? "nexus-mobile-link nexus-mobile-add" : `nexus-mobile-link ${active ? "active" : ""}`}>
            <Icon size={featured ? 25 : 22} strokeWidth={2.5} />
            {!featured && <span>{label}</span>}
          </Link>;
        })}
      </nav>
    </div>
  );
}
