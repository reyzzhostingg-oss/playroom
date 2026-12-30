"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type CallInfo = {
  id: string;
  conversation_id: string;
  started_by: string;
  call_type: "voice" | "video";
  status: "ringing" | "active" | "ended" | "missed" | "rejected";
};
type RemoteStream = { userId: string; stream: MediaStream };
type Signal = {
  from: string;
  to: string;
  kind: "offer" | "answer" | "ice";
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

function RemoteTile({ item, video }: { item: RemoteStream; video: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = item.stream;
    if (audioRef.current) audioRef.current.srcObject = item.stream;
  }, [item.stream]);
  return (
    <article className="brutal-card min-w-0 overflow-hidden bg-white p-3">
      {video
        ? <video ref={videoRef} autoPlay playsInline className="aspect-video w-full rounded-xl bg-zinc-900 object-cover" />
        : <audio ref={audioRef} autoPlay />}
      <p className="mt-2 truncate text-xs font-black">Peserta {item.userId.slice(0, 8)}</p>
    </article>
  );
}

export default function CallRoomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const callId = params.id;
  const [call, setCall] = useState<CallInfo | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<RemoteStream[]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Menghubungkan...");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const iceServersRef = useRef<RTCIceServer[]>([{ urls: "stun:stun.l.google.com:19302" }]);

  useEffect(() => {
    let stopped = false;
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    let stream: MediaStream | null = null;
    let supabase: ReturnType<typeof createClient> | null = null;
    const peers = new Map<string, RTCPeerConnection>();
    const queuedIce = new Map<string, RTCIceCandidateInit[]>();
    const offersInProgress = new Set<string>();
    let currentUserId = "";
    let loadedCall: CallInfo | null = null;

    const sendSignal = async (signal: Signal) => {
      if (!channel || stopped) return;
      await channel.send({ type: "broadcast", event: "signal", payload: signal });
    };

    const createPeer = (remoteId: string) => {
      const existing = peers.get(remoteId);
      if (existing) return existing;
      if (!stream) throw new Error("Media lokal belum siap.");

      const pc = new RTCPeerConnection({
        iceServers: iceServersRef.current
      });
      peers.set(remoteId, pc);
      stream.getTracks().forEach(track => pc.addTrack(track, stream as MediaStream));
      pc.onicecandidate = event => {
        if (event.candidate) {
          void sendSignal({
            from: currentUserId,
            to: remoteId,
            kind: "ice",
            candidate: event.candidate.toJSON()
          });
        }
      };
      pc.ontrack = event => {
        const remote = event.streams[0] ?? new MediaStream([event.track]);
        setRemoteStreams(current => {
          const next = current.filter(item => item.userId !== remoteId);
          return [...next, { userId: remoteId, stream: remote }];
        });
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") setStatus("Terhubung");
        if (pc.connectionState === "failed") setStatus("Koneksi gagal. Coba jaringan lain.");
        if (pc.connectionState === "disconnected") setStatus("Menyambungkan kembali...");
      };
      return pc;
    };

    const drainIce = async (remoteId: string, pc: RTCPeerConnection) => {
      const pending = queuedIce.get(remoteId) ?? [];
      queuedIce.delete(remoteId);
      for (const candidate of pending) {
        await pc.addIceCandidate(candidate).catch(() => undefined);
      }
    };

    const handleSignal = async (signal: Signal) => {
      if (stopped || signal.to !== currentUserId || signal.from === currentUserId) return;
      try {
        const pc = createPeer(signal.from);
        if (signal.kind === "offer" && signal.description) {
          await pc.setRemoteDescription(signal.description);
          await drainIce(signal.from, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (pc.localDescription) {
            await sendSignal({
              from: currentUserId,
              to: signal.from,
              kind: "answer",
              description: pc.localDescription.toJSON()
            });
          }
        } else if (signal.kind === "answer" && signal.description) {
          await pc.setRemoteDescription(signal.description);
          await drainIce(signal.from, pc);
        } else if (signal.kind === "ice" && signal.candidate) {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(signal.candidate);
          } else {
            const pending = queuedIce.get(signal.from) ?? [];
            pending.push(signal.candidate);
            queuedIce.set(signal.from, pending);
          }
        }
      } catch {
        setError("Negosiasi koneksi gagal. Periksa izin kamera/mikrofon dan jaringan.");
      }
    };

    const start = async () => {
      try {
        const response = await fetch(`/api/calls/${callId}`, { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.message || json.error || "Panggilan tidak tersedia.");
        const info = json.data as CallInfo;
        loadedCall = info;
        currentUserId = json.current_user_id as string;
        if (info.status === "ended" || info.status === "missed" || info.status === "rejected") {
          throw new Error("Panggilan ini sudah berakhir.");
        }
        setCall(info);

        try {
          const iceResponse = await fetch("/api/calls/ice-servers", { cache: "no-store" });
          const iceJson = await iceResponse.json();
          if (iceResponse.ok && Array.isArray(iceJson.data?.ice_servers)) {
            iceServersRef.current = iceJson.data.ice_servers;
          }
        } catch {
          // Keep the STUN fallback if optional TURN configuration is unavailable.
        }

        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Browser ini tidak mendukung akses kamera/mikrofon. Buka melalui HTTPS.");
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: info.call_type === "video" ? { facingMode: "user" } : false
        });
        if (stopped) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        // Accept a call only after this device has granted the requested media permissions.
        const joinResponse = await fetch(`/api/calls/${callId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join" })
        });
        const joinJson = await joinResponse.json();
        if (!joinResponse.ok) {
          stream.getTracks().forEach(track => track.stop());
          throw new Error(joinJson.message || joinJson.error || "Tidak dapat bergabung ke panggilan.");
        }

        setLocalStream(stream);
        setStatus("Menunggu peserta lain...");
        supabase = createClient();
        channel = supabase.channel(`nexus-call:${callId}`, {
          config: { private: true, broadcast: { self: false }, presence: { key: currentUserId } }
        });

        channel
          .on("broadcast", { event: "signal" }, event => {
            void handleSignal(event.payload as Signal);
          })
          .on("presence", { event: "sync" }, () => {
            if (!channel || stopped) return;
            const participantIds = Object.keys(channel.presenceState()).filter(id => id !== currentUserId);
            for (const [remoteId, pc] of peers) {
              if (!participantIds.includes(remoteId)) {
                pc.close();
                peers.delete(remoteId);
                setRemoteStreams(current => current.filter(item => item.userId !== remoteId));
              }
            }
            for (const remoteId of participantIds) {
              if (currentUserId < remoteId && !peers.has(remoteId) && !offersInProgress.has(remoteId)) {
                offersInProgress.add(remoteId);
                void (async () => {
                  try {
                    const pc = createPeer(remoteId);
                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);
                    if (pc.localDescription) {
                      await sendSignal({
                        from: currentUserId,
                        to: remoteId,
                        kind: "offer",
                        description: pc.localDescription.toJSON()
                      });
                    }
                  } catch {
                    setError("Tidak dapat memulai koneksi ke peserta.");
                  } finally {
                    offersInProgress.delete(remoteId);
                  }
                })();
              }
            }
          })
          .on("postgres_changes", {
            event: "UPDATE", schema: "public", table: "nexus_calls", filter: `id=eq.${callId}`
          }, payload => {
            const next = payload.new as { status?: string };
            if (next.status === "ended" || next.status === "missed" || next.status === "rejected") {
              setStatus("Panggilan telah berakhir");
              setError("Panggilan telah diakhiri.");
            }
          })
          .subscribe(async state => {
            if (state === "SUBSCRIBED" && channel) {
              await channel.track({ user_id: currentUserId, joined_at: new Date().toISOString() });
            }
          });
      } catch (err) {
        stream?.getTracks().forEach(track => track.stop());
        setLocalStream(null);
        if (loadedCall?.started_by === currentUserId && !stopped) {
          await fetch(`/api/calls/${callId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "end" })
          }).catch(() => undefined);
        }
        setError(err instanceof Error ? err.message : "Panggilan gagal dimulai.");
        setStatus("Tidak tersambung");
      }
    };

    void start();
    return () => {
      stopped = true;
      peers.forEach(pc => pc.close());
      peers.clear();
      stream?.getTracks().forEach(track => track.stop());
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [callId]);

  useEffect(() => {
    if (localVideoRef.current && localStream) localVideoRef.current.srcObject = localStream;
  }, [localStream]);

  const toggleMute = () => {
    const next = !muted;
    localStream?.getAudioTracks().forEach(track => { track.enabled = !next; });
    setMuted(next);
  };

  const toggleCamera = () => {
    const next = !cameraOff;
    localStream?.getVideoTracks().forEach(track => { track.enabled = !next; });
    setCameraOff(next);
  };

  const endCall = async () => {
    setBusy(true);
    try {
      await fetch(`/api/calls/${callId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "end" })
      });
    } finally {
      router.push("/chat");
    }
  };

  return (
    <main className="min-h-screen bg-[#171717] p-4 text-white sm:p-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex items-center justify-between">
          <Link href="/chat" className="font-black">← Kembali ke Chat</Link>
          <span className="text-xs font-black tracking-[.2em] text-[#B8F34A]">NEXUS CALL</span>
        </header>
        <section className="rounded-3xl border-2 border-black bg-[#242424] p-5 shadow-[6px_6px_0_0_#9747FF] sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black tracking-widest text-[#B8F34A]">{call?.call_type === "video" ? "VIDEO CALL" : "VOICE CALL"}</p>
              <h1 className="mt-2 text-3xl font-black sm:text-4xl">NEXUS Call Room</h1>
              <p className="mt-2 text-sm text-zinc-300">{status}</p>
            </div>
            <span className="rounded-xl border-2 border-white/30 bg-black px-3 py-2 text-xs font-black">{remoteStreams.length + (localStream ? 1 : 0)} peserta aktif</span>
          </div>

          {error && <p role="alert" className="mt-5 rounded-xl border-2 border-[#FF5CA8] bg-[#451d32] p-3 text-sm font-bold text-white">{error}</p>}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {call?.call_type === "video" && (
              <article className="overflow-hidden rounded-2xl border-2 border-white/20 bg-black p-3">
                {localStream?.getVideoTracks().length
                  ? <video ref={localVideoRef} autoPlay muted playsInline className="aspect-video w-full rounded-xl object-cover" />
                  : <div className="grid aspect-video place-items-center text-5xl">🎥</div>}
                <p className="mt-2 text-xs font-black">Kamu {cameraOff ? "· Kamera mati" : ""}</p>
              </article>
            )}
            {remoteStreams.map(item => <RemoteTile key={item.userId} item={item} video={call?.call_type === "video"} />)}
            {remoteStreams.length === 0 && (
              <div className="grid min-h-40 place-items-center rounded-2xl border-2 border-dashed border-white/30 p-6 text-center text-sm text-zinc-300">
                Menunggu teman bergabung ke ruang panggilan...
              </div>
            )}
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button onClick={toggleMute} disabled={!localStream} className="rounded-xl border-2 border-white bg-[#FFE14A] px-5 py-3 text-sm font-black text-black disabled:opacity-50">{muted ? "Aktifkan Mic" : "Bisukan Mic"}</button>
            {call?.call_type === "video" && <button onClick={toggleCamera} disabled={!localStream} className="rounded-xl border-2 border-white bg-white px-5 py-3 text-sm font-black text-black disabled:opacity-50">{cameraOff ? "Aktifkan Kamera" : "Matikan Kamera"}</button>}
            <button onClick={endCall} disabled={busy} className="rounded-xl border-2 border-black bg-[#FF5CA8] px-7 py-3 text-sm font-black text-black shadow-[3px_3px_0_0_white] disabled:opacity-50">{busy ? "Mengakhiri..." : "Akhiri Panggilan"}</button>
          </div>
          <p className="mt-6 text-center text-[11px] text-zinc-400">Panggilan memakai WebRTC peer-to-peer. Kualitas koneksi bergantung pada jaringan dan dukungan NAT perangkat.</p>
        </section>
      </div>
    </main>
  );
}
