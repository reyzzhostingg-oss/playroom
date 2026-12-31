"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
type Chat = { role: string; joined_at: string; nexus_conversations: { id: string; kind: string; title: string | null; description: string | null; created_at: string; created_by: string } | null };
type Member = { user_id: string; role: string; joined_at: string; profile: { id: string; username: string; display_name: string; avatar_url: string | null } | null; is_me: boolean };
type Message = { id: string; sender_id: string; body: string | null; reply_to: string | null; created_at: string; media_url: string | null; media_name: string | null; media_type: string | null; is_automated: boolean; reactions: { emoji: string; count: number; reacted_by_me: boolean }[] };
type Call = { id: string; call_type: "voice" | "video"; status: "ringing" | "active" };
type Poll = { id: string; question: string; options: { index: number; label: string; count: number }[]; total_votes: number; my_vote: number | null; created_at: string };
type Streak = { current_count: number; best_count: number; last_activity_date: string };
type ChatListMeta = { title: string; streak: number; avatarUrl: string | null };
const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "🎉", "🔥"] as const;
export default function ChatPage() {
  const router = useRouter();
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatListMeta, setChatListMeta] = useState<Record<string, ChatListMeta>>({});
  const [members, setMembers] = useState<Member[]>([]);
  const [inviteUsername, setInviteUsername] = useState("");
  const [memberBusy, setMemberBusy] = useState(false);
  const [memberNotice, setMemberNotice] = useState("");
  const [newChatKind, setNewChatKind] = useState<"group" | "channel">("group");
  const [active, setActive] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeCall, setActiveCall] = useState<Call | null>(null);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [pollBusy, setPollBusy] = useState(false);
  const [streak, setStreak] = useState<Streak | null>(null);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [reactionBusy, setReactionBusy] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [recording, setRecording] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const loadChats = useCallback(async () => {
    const response = await fetch("/api/chats", { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Tidak dapat memuat chat.");
    const nextChats = (json.data ?? []) as Chat[];
    setChats(nextChats);
    const nextMeta = await Promise.all(nextChats.filter(item => item.nexus_conversations).map(async item => {
      const conversation = item.nexus_conversations!;
      const [memberResponse, streakResponse] = await Promise.all([
        fetch(`/api/chats/${conversation.id}/members`, { cache: "no-store" }).catch(() => null),
        fetch(`/api/chats/${conversation.id}/streak`, { cache: "no-store" }).catch(() => null)
      ]);
      const memberJson = memberResponse?.ok ? await memberResponse.json().catch(() => ({})) : {};
      const streakJson = streakResponse?.ok ? await streakResponse.json().catch(() => ({})) : {};
      const otherMember = (memberJson.data as Member[] | undefined)?.find(member => !member.is_me)?.profile;
      const title = conversation.title ||
        (conversation.kind === "direct"
          ? otherMember?.display_name || otherMember?.username || "Percakapan pribadi"
          : conversation.kind === "channel" ? "Channel Nexus" : "Grup Nexus");
      return [conversation.id, {
        title,
        streak: Math.max(0, Number(streakJson.data?.current_count ?? 0)),
        avatarUrl: otherMember?.avatar_url ?? null
      }] as const;
    }));
    setChatListMeta(Object.fromEntries(nextMeta));
    const requested = new URLSearchParams(window.location.search).get("conversation_id");
    const requestedExists = requested && json.data?.some((item: Chat) => item.nexus_conversations?.id === requested);
    if (requestedExists) setActive(requested);
    else if (!active && json.data?.[0]?.nexus_conversations?.id) setActive(json.data[0].nexus_conversations.id);
  }, [active]);
  const loadMessages = useCallback(async (chatId: string) => {
    if (!chatId) return;
    const response = await fetch(`/api/chats/${chatId}/messages`, { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Tidak dapat memuat pesan.");
    setMessages(json.data ?? []);
  }, []);
  const loadPolls = useCallback(async (chatId: string) => {
    if (!chatId) { setPolls([]); return; }
    const response = await fetch(`/api/chats/${chatId}/polls`, { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Tidak dapat memuat polling.");
    setPolls(json.data ?? []);
  }, []);
  const loadMembers = useCallback(async (chatId: string) => {
    if (!chatId) { setMembers([]); return; }
    const response = await fetch(`/api/chats/${chatId}/members`, { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || "Tidak dapat memuat anggota.");
    setMembers(json.data ?? []);
  }, []);
  const loadStreak = useCallback(async (chatId: string) => {
    if (!chatId) { setStreak(null); return; }
    const response = await fetch(`/api/chats/${chatId}/streak`, { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || "Tidak dapat memuat streak.");
    setStreak(json.data ? {
      current_count: json.data.current_count,
      best_count: json.data.best_count,
      last_activity_date: json.data.last_activity_date
    } : null);
  }, []);
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("conversation_id");
    if (requested) setActive(requested);
  }, []);
  useEffect(() => { loadChats().catch(e => setError(e.message)); }, [loadChats]);
  useEffect(() => {
    if (!active) { setActiveCall(null); setPolls([]); setStreak(null); setMembers([]); return; }
    loadMessages(active).catch(e => setError(e.message));
    const activeSummary = chats.find(item => item.nexus_conversations?.id === active)?.nexus_conversations;
    if (activeSummary && activeSummary.kind !== "direct") loadMembers(active).catch(e => setError(e.message));
    else setMembers([]);
    loadPolls(active).catch(e => setError(e.message));
    loadStreak(active).catch(e => setError(e.message));
    const refreshCall = () => {
      fetch(`/api/calls?conversation_id=${active}`, { cache: "no-store" })
        .then(async response => {
          const json = await response.json();
          if (!response.ok) throw new Error(json.message || "Tidak dapat memuat status panggilan.");
          setActiveCall(json.data ?? null);
        }).catch(e => setError(e.message));
    };
    refreshCall();
    const supabase = createClient();
    const channel = supabase.channel(`chat:${active}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "nexus_messages", filter: `conversation_id=eq.${active}` }, () => {
        void loadMessages(active).catch(e => setError(e.message));
        void loadStreak(active).catch(e => setError(e.message));
        void loadChats().catch(e => setError(e.message));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "nexus_calls", filter: `conversation_id=eq.${active}` }, refreshCall)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "nexus_calls", filter: `conversation_id=eq.${active}` }, refreshCall)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [active, chats, loadMessages, loadMembers, loadPolls, loadStreak]);
  async function createChat(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/chats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, kind: newChatKind }) });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || "Gagal membuat ruang.");
      setTitle(""); await loadChats(); setActive(json.data.id); setNewChatKind("group");
    } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  }
  async function toggleReaction(messageId: string, emoji: string) {
    if (!active || reactionBusy) return;
    setReactionBusy(`${messageId}:${emoji}`);
    setError("");
    try {
      const response = await fetch(`/api/chats/${active}/messages/${messageId}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Reaksi gagal disimpan.");
      await loadMessages(active);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reaksi gagal disimpan.");
    } finally {
      setReactionBusy("");
    }
  }

  async function inviteMember(event: React.FormEvent) {
    event.preventDefault();
    if (!active || !inviteUsername.trim() || memberBusy) return;
    setMemberBusy(true); setError(""); setMemberNotice("");
    try {
      const response = await fetch(`/api/chats/${active}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: inviteUsername.trim() })
      });
      const json = await response.json();
      if (!response.ok) {
        const code = String(json.error || "");
        const message = code.includes("FRIENDSHIP_REQUIRED") ? "Pengguna harus sudah menjadi temanmu."
          : code.includes("ALREADY_MEMBER") ? "Pengguna sudah menjadi anggota."
          : code.includes("ONLY_GROUP_OWNER") ? "Hanya pemilik grup/channel yang dapat mengundang."
          : json.message || code || "Undangan gagal dikirim.";
        throw new Error(message);
      }
      setInviteUsername("");
      setMemberNotice(`@${json.data.username} berhasil ditambahkan.`);
      await loadMembers(active);
      await loadChats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Undangan gagal dikirim.");
    } finally {
      setMemberBusy(false);
    }
  }
  async function sendMessage(event: React.FormEvent) {
    event.preventDefault();
    if (!active || (!body.trim() && !attachment)) return;
    setBusy(true); setError("");
    try {
      let media: { media_url?: string; media_name?: string; media_type?: string } = {};
      if (attachment) {
        const form = new FormData();
        form.append("file", attachment);
        form.append("bucket", "chat-media");
        form.append("conversation_id", active);
        const uploadResponse = await fetch("/api/storage/upload", { method: "POST", body: form });
        const uploadJson = await uploadResponse.json();
        if (!uploadResponse.ok) throw new Error(uploadJson.message || uploadJson.error || "Media gagal diunggah.");
        media = {
          media_url: uploadJson.data.path,
          media_name: attachment.name,
          media_type: attachment.type.split(";")[0]
        };
      }

      const response = await fetch(`/api/chats/${active}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim(), reply_to: replyTo?.id, ...media })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Pesan gagal dikirim.");
      setMessages(current => current.some(item => item.id === json.data.id) ? current : [...current, json.data]);
      setBody("");
      setReplyTo(null);
      setAttachment(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await loadStreak(active);
      await loadChats();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleVoiceRecording() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Perekam suara tidak didukung browser ini. Pilih file audio sebagai gantinya.");
      return;
    }

    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferred = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
      const mimeType = preferred.find(type => MediaRecorder.isTypeSupported(type));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = event => { if (event.data.size > 0) chunks.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        recorderRef.current = null;
        setRecording(false);
        const rawType = recorder.mimeType || "audio/webm";
        const safeType = rawType.split(";")[0];
        const blob = new Blob(chunks, { type: safeType });
        if (blob.size > 0) {
          const ext = safeType === "audio/ogg" ? "ogg" : safeType === "audio/mp4" ? "m4a" : "webm";
          setAttachment(new File([blob], `nexus-voice-${Date.now()}.${ext}`, { type: safeType }));
        }
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Izin mikrofon tidak tersedia.");
    }
  }
  async function createPoll(event: React.FormEvent) {
    event.preventDefault();
    if (!active || pollBusy) return;
    const options = pollOptions.map(option => option.trim()).filter(Boolean);
    if (options.length < 2) { setError("Polling membutuhkan minimal dua pilihan."); return; }
    setPollBusy(true); setError("");
    try {
      const response = await fetch(`/api/chats/${active}/polls`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: pollQuestion, options })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Polling gagal dibuat.");
      setPollQuestion(""); setPollOptions(["", ""]); setShowPollForm(false);
      await loadPolls(active);
    } catch (err) { setError(err instanceof Error ? err.message : "Polling gagal dibuat."); }
    finally { setPollBusy(false); }
  }
  async function votePoll(pollId: string, optionIndex: number) {
    if (!active || pollBusy) return;
    setPollBusy(true); setError("");
    try {
      const response = await fetch(`/api/chats/${active}/polls/${pollId}/vote`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ option_index: optionIndex })
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.message || json.error || "Suara gagal disimpan.");
      await loadPolls(active);
    } catch (err) { setError(err instanceof Error ? err.message : "Suara gagal disimpan."); }
    finally { setPollBusy(false); }
  }
  async function startCall(callType: "voice" | "video") {
    if (!active) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/calls", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversation_id: active, call_type: callType })
      });
      const json = await response.json();
      if (response.status === 409 && json.data?.id) {
        router.push(`/calls/${json.data.id}`);
        return;
      }
      if (!response.ok) throw new Error(json.message || json.error || "Panggilan gagal dibuat.");
      router.push(`/calls/${json.data.id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  }
  const selectedChat = chats.find(item => item.nexus_conversations?.id === active) ?? null;
  const selectedConversation = selectedChat?.nexus_conversations ?? null;

  return <main className="min-h-screen bg-[#f7f7f4] p-4 sm:p-8"><div className="mx-auto max-w-6xl">
    <header className="mb-6 flex items-center justify-between"><Link href="/dashboard" className="font-black">← NEXUS CHAT</Link><span className="text-xs font-black tracking-widest text-[#9747FF]">REALTIME MESSAGING</span></header>
    <div className="grid min-h-[70vh] gap-5 md:grid-cols-[280px_1fr]">
      <aside className="brutal-card bg-white p-4"><h1 className="text-xl font-black">Ruang chat</h1>
        <form onSubmit={createChat} className="my-4 grid gap-2"><input className="field min-w-0" value={title} onChange={e => setTitle(e.target.value)} placeholder="Nama ruang" required maxLength={80}/><div className="flex gap-2"><select value={newChatKind} onChange={e => setNewChatKind(e.target.value as "group" | "channel")} className="field min-w-0 flex-1"><option value="group">Grup</option><option value="channel">Channel</option></select><button className="brutal-button bg-[#FFE14A] px-4" disabled={busy}>Buat +</button></div></form>
        <div className="space-y-2">{chats.map(chat => {
          const conversation = chat.nexus_conversations;
          if (!conversation) return null;
          const meta = chatListMeta[conversation.id];
          const selected = active === conversation.id;
          return <button key={conversation.id} onClick={() => setActive(conversation.id)}
            className={`flex w-full items-center gap-3 rounded-xl border border-violet-500/50 p-3 text-left text-sm font-bold transition ${selected ? "bg-violet-900/80 shadow-[0_0_14px_rgba(151,71,255,0.25)]" : "bg-[#100820] hover:bg-violet-950/60"}`}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-violet-500/60 bg-gradient-to-br from-[#4b168d] to-[#101c4d] text-lg text-white">
              {meta?.avatarUrl && conversation.kind === "direct" ? <img src={meta.avatarUrl} alt="" className="size-full rounded-full object-cover" /> : conversation.kind === "channel" ? "📢" : conversation.kind === "group" ? "👥" : "💬"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-white">{meta?.title || conversation.title || (conversation.kind === "direct" ? "Percakapan pribadi" : conversation.kind === "channel" ? "Channel Nexus" : "Grup Nexus")}</span>
              <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wider text-violet-300">{conversation.kind === "direct" ? "Chat pribadi" : conversation.kind === "channel" ? "Channel" : "Grup"}</span>
            </span>
            {meta?.streak ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-orange-400/40 bg-orange-950/70 px-2 py-1 text-xs font-black text-orange-300" title={`Streak ${meta.streak} hari`}><span aria-hidden="true">🔥</span>{meta.streak}</span> : null}
          </button>;
        })}</div>
      </aside>
      <section className="brutal-card flex min-h-[65vh] flex-col bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-black pb-3">
          <span className="font-black">Pesan</span>
          <div className="flex flex-wrap gap-2">
            {activeCall && <Link href={`/calls/${activeCall.id}`} className="rounded-lg border-2 border-black bg-[#B8F34A] px-3 py-2 text-xs font-black">Gabung {activeCall.call_type === "video" ? "Video" : "Voice"} Call</Link>}
            <button onClick={() => startCall("voice")} disabled={!active || busy} className="rounded-lg border-2 border-black bg-[#FFE14A] px-3 py-2 text-xs font-black disabled:opacity-40">☎ Voice</button>
            <button onClick={() => startCall("video")} disabled={!active || busy} className="rounded-lg border-2 border-black bg-[#397BFF] px-3 py-2 text-xs font-black text-white disabled:opacity-40">▣ Video</button>
          </div>
        </div>
        {selectedConversation && selectedConversation.kind !== "direct" && (
          <section className="mt-4 rounded-2xl border-2 border-black bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-black tracking-widest">{selectedConversation.kind === "channel" ? "CHANNEL MEMBERS" : "GROUP MEMBERS"}</p>
                <p className="mt-1 text-[11px] text-zinc-500">{members.length} anggota · {selectedChat?.role === "owner" ? "Kamu pemilik ruang" : "Anggota ruang"}</p>
              </div>
              <button type="button" onClick={() => loadMembers(active).catch(e => setError(e.message))} className="rounded-lg border-2 border-black bg-[#FFE14A] px-3 py-2 text-[10px] font-black">Refresh anggota</button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {members.map(member => (
                <div key={member.user_id} className="flex min-w-0 items-center gap-2 rounded-xl border-2 border-black bg-[#f7f7f4] px-3 py-2">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-black bg-[#B8F34A] text-xs font-black">
                    {(member.profile?.display_name || member.profile?.username || "N").slice(0,1).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block max-w-36 truncate text-xs font-black">{member.profile?.display_name || member.profile?.username || "Pengguna"}</span>
                    <span className="block text-[10px] text-zinc-500">@{member.profile?.username || "akun"} · {member.role}</span>
                  </span>
                </div>
              ))}
              {!members.length && <p className="text-xs text-zinc-500">Belum ada data anggota.</p>}
            </div>
            {selectedChat?.role === "owner" && (
              <form onSubmit={inviteMember} className="mt-4 flex flex-col gap-2 border-t-2 border-black/10 pt-3 sm:flex-row">
                <input value={inviteUsername} onChange={event => setInviteUsername(event.target.value)} minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required placeholder="Username teman yang sudah terhubung" className="field min-w-0 flex-1" />
                <button disabled={memberBusy || !inviteUsername.trim()} className="rounded-xl border-2 border-black bg-[#B8F34A] px-4 py-3 text-xs font-black disabled:opacity-40">{memberBusy ? "Menambahkan..." : "Tambah anggota"}</button>
              </form>
            )}
            {memberNotice && <p role="status" className="mt-2 text-xs font-bold text-green-800">{memberNotice}</p>}
            <p className="mt-2 text-[10px] text-zinc-500">Undangan hanya bisa dilakukan oleh pemilik ruang dan pengguna yang sudah menjadi teman.</p>
          </section>
        )}
        <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-black bg-[#FF5CA8] p-4">
          <div><p className="text-xs font-black tracking-widest">CHAT STREAK</p><p className="mt-1 text-sm font-black">🔥 {streak?.current_count ?? 0} hari beruntun</p></div>
          <div className="text-right"><p className="text-[10px] font-black tracking-widest">REKOR TERBAIK</p><p className="mt-1 text-lg font-black">{streak?.best_count ?? 0} hari</p></div>
          <p className="w-full text-[10px] font-semibold">Streak ruang bertambah saat minimal dua anggota berbeda saling aktif pada hari yang sama.</p>
        </section>
        <section className="mt-4 rounded-2xl border-2 border-black bg-[#f7f7f4] p-3">
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-xs font-black tracking-widest">POLLING</p><p className="text-[11px] text-zinc-500">Minta pendapat anggota chat.</p></div>
            <button type="button" onClick={() => setShowPollForm(value => !value)} disabled={!active || pollBusy}
              className="rounded-lg border-2 border-black bg-[#FFE14A] px-3 py-2 text-xs font-black disabled:opacity-40">{showPollForm ? "Tutup" : "＋ Buat Poll"}</button>
          </div>
          {showPollForm && (
            <form onSubmit={createPoll} className="mt-3 rounded-xl border-2 border-black bg-white p-3">
              <label className="grid gap-1 text-xs font-black">Pertanyaan
                <input value={pollQuestion} onChange={event => setPollQuestion(event.target.value)} minLength={3} maxLength={200} required className="field" placeholder="Contoh: Main game apa nanti?" />
              </label>
              <div className="mt-3 space-y-2">
                {pollOptions.map((option,index) => (
                  <div key={index} className="flex gap-2">
                    <input value={option} onChange={event => setPollOptions(current => current.map((item,i) => i === index ? event.target.value : item))}
                      maxLength={80} required={index < 2} placeholder={`Pilihan ${index+1}`} className="field min-w-0 flex-1" />
                    {pollOptions.length > 2 && <button type="button" onClick={() => setPollOptions(current => current.filter((_,i) => i !== index))} className="rounded-lg border-2 border-black px-3 text-xs font-black">×</button>}
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={pollOptions.length >= 6} onClick={() => setPollOptions(current => [...current, ""])} className="rounded-lg border-2 border-black bg-white px-3 py-2 text-xs font-black disabled:opacity-40">Tambah pilihan</button>
                <button disabled={pollBusy || !pollQuestion.trim() || pollOptions.filter(item => item.trim()).length < 2} className="rounded-lg border-2 border-black bg-[#B8F34A] px-4 py-2 text-xs font-black disabled:opacity-40">{pollBusy ? "Menyimpan..." : "Terbitkan Poll"}</button>
              </div>
            </form>
          )}
          <div className="mt-3 space-y-3">
            {polls.map(poll => (
              <article key={poll.id} className="rounded-xl border-2 border-black bg-white p-3">
                <div className="flex items-start justify-between gap-3"><h3 className="font-black">{poll.question}</h3><span className="shrink-0 text-[10px] font-bold text-zinc-500">{poll.total_votes} suara</span></div>
                <div className="mt-3 space-y-2">
                  {poll.options.map(option => {
                    const percent = poll.total_votes ? Math.round(option.count / poll.total_votes * 100) : 0;
                    return <button key={option.index} type="button" disabled={pollBusy} onClick={() => votePoll(poll.id, option.index)}
                      className={`relative w-full overflow-hidden rounded-lg border-2 border-black p-2 text-left text-xs font-bold disabled:opacity-70 ${poll.my_vote === option.index ? "bg-[#FFE14A]" : "bg-white"}`}>
                      <span className="absolute inset-y-0 left-0 bg-[#B8F34A]/70" style={{ width: `${percent}%` }} />
                      <span className="relative flex justify-between gap-2"><span>{option.label}{poll.my_vote === option.index ? " ✓" : ""}</span><span>{percent}% · {option.count}</span></span>
                    </button>;
                  })}
                </div>
                <p className="mt-2 text-[10px] text-zinc-500">{poll.my_vote === null ? "Pilih satu jawaban. Suara bisa diubah." : "Suaramu tercatat. Ketuk pilihan lain untuk mengubah."}</p>
              </article>
            ))}
            {!polls.length && <p className="text-xs text-zinc-500">Belum ada polling di chat ini.</p>}
          </div>
        </section>
        <div className="flex-1 space-y-3 overflow-y-auto py-4">
          {messages.map(message => <article key={message.id} className="max-w-[90%] rounded-2xl border-2 border-black bg-[#f0e9ff] p-3">
            {message.reply_to && (() => {
              const parent = messages.find(item => item.id === message.reply_to);
              return <div className="mb-2 rounded-lg border-l-4 border-[#9747FF] bg-white/80 p-2 text-[11px]"><p className="font-black">Membalas pesan</p><p className="mt-1 line-clamp-2 text-zinc-600">{parent?.body || parent?.media_name || "Pesan sebelumnya"}</p></div>;
            })()}
            {message.body && <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>}
            {message.media_url && message.media_type?.startsWith("image/") && <img src={message.media_url} alt={message.media_name || "Gambar kiriman"} className="mt-2 max-h-72 max-w-full rounded-xl border-2 border-black object-contain" />}
            {message.media_url && message.media_type?.startsWith("video/") && <video src={message.media_url} controls playsInline className="mt-2 max-h-72 w-full rounded-xl border-2 border-black" />}
            {message.media_url && message.media_type?.startsWith("audio/") && <div className="mt-2 rounded-xl border-2 border-black bg-white p-3"><p className="mb-2 text-xs font-black">🎙️ {message.media_name || "Voice note"}</p><audio src={message.media_url} controls className="w-full" /></div>}
            {message.media_url && !message.media_type?.startsWith("image/") && !message.media_type?.startsWith("video/") && !message.media_type?.startsWith("audio/") && <a href={message.media_url} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-2 rounded-xl border-2 border-black bg-white p-3 text-sm font-bold underline">📎 {message.media_name || "Buka lampiran"}</a>}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2"><time className="text-[10px] text-zinc-500">{new Date(message.created_at).toLocaleString("id-ID")}</time>{message.is_automated && <span className="rounded border border-black/40 bg-[#FFE14A] px-2 py-0.5 text-[9px] font-black">AUTO-REPLY</span>}</div>
              <button type="button" disabled={busy || !active} onClick={() => setReplyTo(message)} className="text-[10px] font-black underline decoration-[#9747FF] underline-offset-2">Balas</button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {message.reactions?.map(reaction => (
                <button key={reaction.emoji} type="button" disabled={Boolean(reactionBusy)}
                  onClick={() => toggleReaction(message.id, reaction.emoji)}
                  className={`rounded-full border-2 border-black px-2 py-1 text-[11px] font-bold disabled:opacity-50 ${reaction.reacted_by_me ? "bg-[#FFE14A]" : "bg-white"}`}>
                  {reaction.emoji} {reaction.count}
                </button>
              ))}
              {QUICK_REACTIONS.map(emoji => {
                const activeReaction = message.reactions?.some(item => item.emoji === emoji && item.reacted_by_me);
                return <button key={emoji} type="button" disabled={Boolean(reactionBusy)}
                  aria-label={`Beri reaksi ${emoji}`}
                  onClick={() => toggleReaction(message.id, emoji)}
                  className={`grid size-7 place-items-center rounded-full border border-black/40 text-sm disabled:opacity-40 ${activeReaction ? "bg-[#FFE14A]" : "bg-white"}`}>{emoji}</button>;
              })}
            </div>
          </article>)}
          {!messages.length && <p className="py-12 text-center text-sm text-zinc-500">Belum ada pesan. Mulai percakapan.</p>}
        </div>
        {error && <p role="alert" className="mb-3 rounded-lg bg-pink-100 p-2 text-sm">{error}</p>}
        {replyTo && <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border-2 border-black bg-[#FFE14A] p-3 text-xs font-bold"><span className="min-w-0 truncate">Membalas: {replyTo.body || replyTo.media_name || "Lampiran"}</span><button type="button" onClick={() => setReplyTo(null)} className="rounded-lg border-2 border-black bg-white px-2 py-1 font-black">Batal</button></div>}
        {attachment && <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border-2 border-black bg-[#FFE14A] p-3 text-xs font-bold"><span className="min-w-0 truncate">📎 {attachment.name}</span><button type="button" onClick={() => { setAttachment(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} className="rounded-lg border-2 border-black bg-white px-2 py-1 font-black">Hapus</button></div>}
        <form onSubmit={sendMessage} className="flex flex-wrap items-center gap-2">
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/mp4,audio/ogg,audio/webm,audio/wav,application/pdf,text/plain" className="hidden"
            onChange={event => { const file = event.target.files?.[0] ?? null; if (file && file.size > 50 * 1024 * 1024) { setError("Ukuran file maksimal 50 MB."); event.target.value = ""; return; } setAttachment(file); }} />
          <button type="button" onClick={() => fileInputRef.current?.click()} disabled={!active || busy || recording} className="rounded-xl border-2 border-black bg-white px-3 py-3 text-xs font-black disabled:opacity-40">＋ File</button>
          <button type="button" onClick={toggleVoiceRecording} disabled={!active || busy} className={`rounded-xl border-2 border-black px-3 py-3 text-xs font-black disabled:opacity-40 ${recording ? "bg-[#FF5CA8]" : "bg-[#FFE14A]"}`}>{recording ? "■ Stop rekam" : "🎙 Rekam"}</button>
          <input className="field min-w-0 flex-1" value={body} onChange={e => setBody(e.target.value)} placeholder="Tulis pesan..." maxLength={4000}/>
          <button className="brutal-button bg-[#9747FF] text-white" disabled={busy || (!body.trim() && !attachment) || !active}>{busy ? "Mengirim..." : "Kirim ↗"}</button>
        </form>
      </section>
    </div>
  </div></main>;
}
