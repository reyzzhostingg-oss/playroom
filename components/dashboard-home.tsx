"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight, Bell, ChevronRight, Flame, Gamepad2, ImagePlus,
  Megaphone, MessageCircle, Plus, Search, Sparkles, Trophy, UsersRound
} from "lucide-react";

type Profile = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
};
type Progress = {
  xp: number;
  coins: number;
  level: number;
  current_level_xp: number;
  next_level_xp: number;
  progress_percent: number;
};
type Conversation = {
  id: string;
  kind: string;
  title: string | null;
  description: string | null;
  created_at: string;
  created_by: string;
};
type ChatRow = {
  role: string;
  joined_at: string;
  nexus_conversations: Conversation | null;
};
type Member = {
  user_id: string;
  profile: { id: string; username: string; display_name: string; avatar_url: string | null } | null;
  is_me: boolean;
};
type Message = {
  sender_id: string;
  body: string | null;
  media_name: string | null;
  media_type: string | null;
  created_at: string;
};
type Streak = { current_count: number; best_count: number; last_activity_date: string } | null;
type Friend = { id: string; username: string; display_name: string; avatar_url: string | null };
type Story = { id: string; user_id: string; caption: string | null; created_at: string; expires_at: string };
type Achievement = { achievement_key: string; title: string; unlocked_at: string | null };
type ChatCard = {
  id: string;
  kind: string;
  title: string;
  preview: string;
  time: string;
  streak: number;
};

async function requestJson<T>(path: string): Promise<T> {
  const response = await fetch(path, { cache: "no-store" });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof json.message === "string" ? json.message : "Tidak dapat memuat data.");
  }
  return json as T;
}
async function safeJson<T>(path: string): Promise<T | null> {
  try { return await requestJson<T>(path); } catch { return null; }
}
function initials(value: string) {
  return value.trim().slice(0, 1).toUpperCase() || "N";
}
function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(date);
}

export default function DashboardHome({ fallbackName }: { fallbackName: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [chatCards, setChatCards] = useState<ChatCard[]>([]);
  const [chatCount, setChatCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const [profileResult, progressResult, chatsResult, friendsResult, storiesResult, achievementsResult] =
        await Promise.all([
          safeJson<{ data: Profile | null }>("/api/profile"),
          safeJson<{ data: Progress }>("/api/progress"),
          safeJson<{ data: ChatRow[] }>("/api/chats"),
          safeJson<{ friends: Friend[] }>("/api/friends"),
          safeJson<{ data: Story[] }>("/api/stories"),
          safeJson<{ data: Achievement[] }>("/api/achievements")
        ]);
      if (!active) return;

      const nextProfile = profileResult?.data ?? null;
      const rows = (chatsResult?.data ?? []).filter(row => row.nexus_conversations);
      setProfile(nextProfile);
      setProgress(progressResult?.data ?? null);
      setFriends(friendsResult?.friends ?? []);
      setStories(storiesResult?.data ?? []);
      setAchievements(achievementsResult?.data ?? []);
      setChatCount(rows.length);
      if (!profileResult || !progressResult || !chatsResult) {
        setError("Sebagian data belum berhasil dimuat. Periksa koneksi lalu muat ulang halaman.");
      }

      const cards = await Promise.all(rows.slice(0, 6).map(async row => {
        const conversation = row.nexus_conversations!;
        const [membersResult, messageResult, streakResult] = await Promise.all([
          safeJson<{ data: Member[] }>("/api/chats/" + conversation.id + "/members"),
          safeJson<{ data: Message[] }>("/api/chats/" + conversation.id + "/messages?preview=1"),
          safeJson<{ data: Streak }>("/api/chats/" + conversation.id + "/streak")
        ]);
        const otherMember = membersResult?.data?.find(member => !member.is_me)?.profile;
        const title = conversation.title ||
          (conversation.kind === "direct"
            ? otherMember?.display_name || otherMember?.username || "Percakapan pribadi"
            : conversation.kind === "channel" ? "Channel Nexus" : "Grup Nexus");
        const latest = messageResult?.data?.[0];
        const preview = latest
          ? (latest.body || (latest.media_name ? "📎 " + latest.media_name : "Lampiran"))
          : "Mulai percakapan";
        return {
          id: conversation.id,
          kind: conversation.kind,
          title,
          preview: latest?.sender_id === nextProfile?.id ? "Kamu: " + preview : preview,
          time: latest?.created_at ? formatTime(latest.created_at) : "",
          streak: streakResult?.data?.current_count ?? 0
        } satisfies ChatCard;
      }));
      if (active) {
        setChatCards(cards);
        setLoading(false);
      }
    }
    void load().catch(() => {
      if (active) {
        setError("Dashboard belum dapat dimuat. Coba muat ulang halaman.");
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  const name = profile?.display_name || profile?.username || fallbackName;
  const unlockedCount = achievements.filter(item => Boolean(item.unlocked_at)).length;
  const storyUsers = Array.from(new Set(stories.map(story => story.user_id))).filter(id => id !== profile?.id).slice(0, 5);
  const friendById = new Map(friends.map(friend => [friend.id, friend]));
  const progressPercent = Math.max(0, Math.min(100, progress?.progress_percent ?? 0));

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 pb-4">
      <header className="flex items-center justify-between gap-3 px-1 pt-1">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-violet-400 bg-gradient-to-br from-[#9c35ff] to-[#3a087e] text-2xl font-black text-white shadow-[0_0_18px_rgba(151,71,255,0.45)]">N</div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-black tracking-tight text-white sm:text-2xl">NEXUS <span className="text-fuchsia-400">CHAT</span></h1>
            <p className="text-[10px] font-semibold tracking-wide text-violet-200 sm:text-xs">Chat · Play · Connect · Together!</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/friends" aria-label="Cari teman" className="grid size-10 place-items-center rounded-xl border border-violet-500/70 bg-[#16092d] text-white shadow-[0_0_12px_rgba(151,71,255,0.15)]"><Search size={19} /></Link>
          <Link href="/notifications" aria-label="Notifikasi" className="relative grid size-10 place-items-center rounded-xl border border-violet-500/70 bg-[#16092d] text-white shadow-[0_0_12px_rgba(151,71,255,0.15)]"><Bell size={19} /></Link>
          <Link href="/settings" aria-label="Pengaturan" className="grid size-10 place-items-center rounded-xl border border-violet-500/70 bg-[#16092d] text-white shadow-[0_0_12px_rgba(151,71,255,0.15)]"><Sparkles size={19} /></Link>
        </div>
      </header>

      <section className="grid gap-3 rounded-[26px] border border-violet-500/70 bg-gradient-to-br from-[#2b0753] via-[#16092e] to-[#090514] p-4 shadow-[0_0_26px_rgba(125,35,230,0.2)] sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
        <div className="flex min-w-0 items-center gap-4">
          <div className="grid size-[76px] shrink-0 place-items-center overflow-hidden rounded-full border-[3px] border-fuchsia-500 bg-[#21103d] text-3xl font-black text-white shadow-[0_0_18px_rgba(192,38,211,0.35)] sm:size-24">
            {profile?.avatar_url ? <img src={profile.avatar_url} alt="Foto profil" className="size-full object-cover" /> : initials(name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-violet-200">HAI, SELAMAT DATANG 👋</p>
            <h2 className="mt-1 truncate text-2xl font-black text-white sm:text-3xl">{name}</h2>
            <p className="mt-1 text-sm font-semibold text-violet-200">Level {progress?.level ?? "—"} <span className="text-violet-400">·</span> {(progress?.xp ?? 0).toLocaleString("id-ID")} / {((progress?.level ?? 1) * 100).toLocaleString("id-ID")} XP</p>
            <div className="mt-3 h-3 max-w-md overflow-hidden rounded-full border border-violet-400/50 bg-[#05020d]">
              <div className="h-full rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-blue-500 shadow-[0_0_12px_rgba(168,85,247,0.8)]" style={{ width: progressPercent + "%" }} />
            </div>
            <p className="mt-1 text-[10px] font-semibold text-violet-300">{progress?.current_level_xp ?? 0} / {progress?.next_level_xp ?? 100} XP menuju level berikutnya</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:w-44 sm:grid-cols-1">
          <div className="rounded-2xl border border-violet-500/60 bg-[#0d061d]/80 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">Koin</p>
            <p className="mt-1 text-xl font-black text-yellow-300">{(progress?.coins ?? 0).toLocaleString("id-ID")}</p>
          </div>
          <div className="rounded-2xl border border-violet-500/60 bg-[#0d061d]/80 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">Badge terbuka</p>
            <p className="mt-1 text-xl font-black text-fuchsia-300">{unlockedCount} <span className="text-xs font-semibold text-violet-300">badge</span></p>
          </div>
        </div>
      </section>

      <section className="rounded-[24px] border border-violet-500/60 bg-[#10071f]/90 p-4 shadow-[0_0_18px_rgba(151,71,255,0.12)]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div><h2 className="text-lg font-black text-white">Stories</h2><p className="text-xs text-violet-300">{stories.length} story aktif</p></div>
          <Link href="/stories" className="text-xs font-extrabold text-fuchsia-300">Lihat semua <ChevronRight size={14} className="inline" /></Link>
        </div>
        <div className="flex gap-4 overflow-x-auto pb-1">
          <Link href="/stories" className="flex w-16 shrink-0 flex-col items-center gap-2 text-center">
            <span className="grid size-16 place-items-center rounded-full border-2 border-dashed border-fuchsia-400 bg-[#280957] text-fuchsia-200 shadow-[0_0_15px_rgba(168,85,247,0.25)]"><Plus size={28} /></span>
            <span className="text-[11px] font-bold text-white">Tambah</span>
          </Link>
          {storyUsers.map(id => {
            const friend = friendById.get(id);
            const label = friend?.display_name || friend?.username || "Nexus member";
            return <Link href="/stories" key={id} className="flex w-16 shrink-0 flex-col items-center gap-2 text-center">
              <span className="grid size-16 place-items-center rounded-full border-[3px] border-violet-500 bg-gradient-to-br from-[#7c2be7] to-[#172b80] text-xl font-black text-white shadow-[0_0_13px_rgba(124,43,231,0.4)]">{initials(label)}</span>
              <span className="w-full truncate text-[11px] font-bold text-violet-100">{label}</span>
            </Link>;
          })}
          {storyUsers.length === 0 && <p className="self-center text-xs text-violet-300">Belum ada story teman. Bagikan cerita pertamamu.</p>}
        </div>
      </section>

      <section className="grid grid-cols-4 gap-2 sm:gap-3">
        <Link href="/chat" className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-violet-500/70 bg-gradient-to-b from-[#441184] to-[#1b0737] p-2 text-center text-white shadow-[0_0_13px_rgba(151,71,255,0.17)]"><MessageCircle size={25} /><span className="text-[11px] font-extrabold sm:text-sm">Chat</span></Link>
        <Link href="/communities" className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-blue-500/60 bg-gradient-to-b from-[#143f91] to-[#0b173c] p-2 text-center text-white shadow-[0_0_13px_rgba(57,123,255,0.14)]"><UsersRound size={25} /><span className="text-[11px] font-extrabold sm:text-sm">Grup</span></Link>
        <Link href="/channels" className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-yellow-500/50 bg-gradient-to-b from-[#65440b] to-[#261607] p-2 text-center text-white shadow-[0_0_13px_rgba(255,225,74,0.12)]"><Megaphone size={25} /><span className="text-[11px] font-extrabold sm:text-sm">Channel</span></Link>
        <Link href="/arcade" className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-pink-500/60 bg-gradient-to-b from-[#751052] to-[#280b2f] p-2 text-center text-white shadow-[0_0_13px_rgba(255,92,168,0.14)]"><Gamepad2 size={25} /><span className="text-[11px] font-extrabold sm:text-sm">Mini Games</span></Link>
      </section>

      <section className="overflow-hidden rounded-[24px] border border-violet-500/60 bg-[#0e061c]/95 shadow-[0_0_18px_rgba(151,71,255,0.12)]">
        <div className="flex items-center justify-between gap-3 border-b border-violet-500/30 px-4 py-4">
          <div><h2 className="text-lg font-black text-white">Chat Terbaru</h2><p className="text-xs text-violet-300">{chatCount} percakapan</p></div>
          <Link href="/chat" className="text-xs font-extrabold text-fuchsia-300">Lihat semua <ChevronRight size={14} className="inline" /></Link>
        </div>
        {chatCards.map(chat => {
          const Icon = chat.kind === "channel" ? Megaphone : chat.kind === "group" ? UsersRound : MessageCircle;
          return <Link key={chat.id} href={"/chat?conversation_id=" + encodeURIComponent(chat.id)} className="flex items-center gap-3 border-b border-violet-500/20 px-4 py-3 transition hover:bg-violet-950/50">
            <span className="grid size-12 shrink-0 place-items-center rounded-full border border-violet-500/70 bg-gradient-to-br from-[#4a168f] to-[#111c55] text-white"><Icon size={22} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-black text-white">{chat.title}</span>
              <span className="mt-1 block truncate text-xs text-violet-200">{chat.preview}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-[10px] text-violet-300">{chat.time}</span>
              {chat.streak > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-[#3a160d] px-2 py-1 text-[10px] font-black text-orange-300"><Flame size={12} fill="#fb923c" /> {chat.streak}</span>}
            </span>
            <ChevronRight size={17} className="shrink-0 text-violet-300" />
          </Link>;
        })}
        {!chatCards.length && <div className="p-7 text-center"><MessageCircle className="mx-auto text-violet-400" size={28} /><p className="mt-2 text-sm font-bold text-white">{loading ? "Memuat percakapan..." : "Belum ada percakapan"}</p><p className="mt-1 text-xs text-violet-300">Mulai chat dengan teman atau buat grup baru.</p><Link href="/chat" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-violet-400 bg-violet-700 px-4 py-2 text-xs font-black text-white">Buka chat <ArrowUpRight size={14} /></Link></div>}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-violet-500/50 bg-gradient-to-r from-[#21084b] to-[#10204d] p-4">
          <div className="flex items-center gap-3"><UsersRound className="text-blue-300" size={24} /><div><p className="text-xs text-violet-200">Teman</p><p className="text-xl font-black text-white">{friends.length}</p></div></div>
        </div>
        <div className="rounded-2xl border border-violet-500/50 bg-gradient-to-r from-[#32104e] to-[#42113b] p-4">
          <div className="flex items-center gap-3"><ImagePlus className="text-pink-300" size={24} /><div><p className="text-xs text-violet-200">Story aktif</p><p className="text-xl font-black text-white">{stories.length}</p></div></div>
        </div>
      </section>

      <Link href="/arcade" className="flex items-center justify-between gap-4 rounded-[22px] border border-fuchsia-500/60 bg-gradient-to-r from-[#4a087c] via-[#28105f] to-[#09204f] p-4 shadow-[0_0_22px_rgba(168,85,247,0.2)]">
        <span className="flex min-w-0 items-center gap-3"><Trophy size={32} className="shrink-0 text-yellow-300" /><span className="min-w-0"><span className="block font-black text-white">Main bareng di Nexus Arcade</span><span className="block text-xs text-violet-200">UNO · Catur · Ludo · Ular Tangga</span></span></span>
        <span className="shrink-0 rounded-xl bg-yellow-300 px-3 py-2 text-xs font-black text-[#1a0d2b]">Main <ChevronRight size={13} className="inline" /></span>
      </Link>

      {error && <p role="status" className="rounded-xl border border-amber-400/50 bg-amber-950/40 p-3 text-xs font-semibold text-amber-100">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-2 text-[10px] text-violet-400">
        <span>Data akun tersinkron dari NEXUS CHAT</span>
        <Link href="/progress" className="font-bold text-fuchsia-300">Detail XP & level →</Link>
      </div>
    </main>
  );
}
