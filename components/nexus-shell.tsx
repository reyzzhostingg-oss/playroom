"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  UserRound, MessageCircle, UsersRound, Megaphone, Gamepad2, CirclePlus,
  Settings, Flame, Trophy, Sparkles, Bell, Home, Crown, ChartNoAxesCombined,
  Search, Plus, Menu, X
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/notifications", { cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(json => { if (active && json) setUnreadCount(Number(json.unread_count ?? (json.data ?? []).filter((item: { read_at: string | null }) => !item.read_at).length)); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  useEffect(() => { setMobileMenuOpen(false); }, [pathname]);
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
            <Image src="/nexus-chat-icon.svg" alt="" width={48} height={48} className="nexus-topbar-logo" priority />
            <span className="nexus-topbar-wordmark">NEXUS <b>CHAT</b><small>Chat · Play · Connect · Together!</small></span>
          </Link>
          <div className="nexus-topbar-actions">
            <Link href="/friends" className="nexus-icon-button" aria-label="Cari teman"><Search size={21} /></Link>
            <Link href="/notifications" className="nexus-icon-button nexus-notification-button" aria-label={unreadCount ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}>
              <Bell size={21} />
              {unreadCount > 0 && <span className="nexus-notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </Link>
            <button type="button" className="nexus-icon-button" aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(value => !value)}>
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </header>
        {mobileMenuOpen && (
          <div className="nexus-mobile-menu" role="dialog" aria-modal="true" aria-label="Menu navigasi">
            <div className="nexus-mobile-menu-panel">
              <div className="flex items-center justify-between border-b border-violet-500/30 pb-3">
                <span className="font-black text-white">MENU NEXUS</span>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="nexus-icon-button" aria-label="Tutup menu"><X size={20} /></button>
              </div>
              <nav className="mt-3 grid grid-cols-2 gap-2">
                {items.map(({ href, label, icon: Icon }) => (
                  <Link key={href} href={href} onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-[#16092d] px-3 py-3 text-xs font-bold text-violet-100">
                    <Icon size={17} />{label}
                  </Link>
                ))}
              </nav>
              <form action="/auth/signout" method="post" className="mt-3">
                <button className="w-full rounded-xl border border-pink-500/50 bg-pink-950/40 px-3 py-3 text-sm font-black text-pink-200">Keluar dari akun</button>
              </form>
            </div>
          </div>
        )}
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
