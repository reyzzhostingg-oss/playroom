"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Card = { id: string; color: "red"|"yellow"|"green"|"blue"|"wild"; value: string };
type GameState = {
  phase?: string;
  players?: string[];
  hand_counts?: Record<string, number>;
  discard_pile?: Card[];
  current_color?: string;
  turn_index?: number;
  direction?: number;
  uno_pending?: string | null;
  uno_called?: boolean;
  has_drawn?: boolean;
  drawn_card_id?: string | null;
  winner?: string | null;
  last_action?: { type?: string; by?: string; penalty?: number; card?: Card };
};
type Room = {
  id: string; game_key: string; status: string; is_public: boolean;
  max_players: number; join_code: string; state: GameState;
  revision: number; created_by: string;
};
type Player = { user_id: string; seat: number; joined_at: string };

const colorClass: Record<Card["color"], string> = {
  red: "bg-[#FF5CA8]",
  yellow: "bg-[#FFE14A]",
  green: "bg-[#B8F34A]",
  blue: "bg-[#397BFF] text-white",
  wild: "bg-[#171717] text-white"
};
const colorNames: Record<string,string> = {
  red: "Merah", yellow: "Kuning", green: "Hijau", blue: "Biru", wild: "Wild"
};
const valueNames: Record<string,string> = {
  skip: "SKIP", reverse: "REVERSE", draw2: "+2", wild: "WILD", wild_draw4: "+4"
};

function CardFace({ card, disabled, onClick }: { card: Card; disabled?: boolean; onClick?: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`relative grid h-32 w-[5.15rem] shrink-0 place-items-center rounded-2xl border-[3px] border-black p-2 shadow-[3px_3px_0_0_#171717] transition hover:-translate-y-2 disabled:cursor-not-allowed disabled:opacity-50 sm:h-36 sm:w-[5.6rem] ${colorClass[card.color]}`}>
      <span className="absolute left-2 top-1 text-[9px] font-black">{card.color === "wild" ? "NEXUS" : colorNames[card.color]}</span>
      <span className="text-3xl font-black leading-none">{valueNames[card.value] ?? card.value}</span>
      <span className="absolute bottom-1 right-2 rotate-180 text-[9px] font-black">{valueNames[card.value] ?? card.value}</span>
    </button>
  );
}

export default function ArcadeRoomPage() {
  const params = useParams<{ roomId: string }>();
  const roomId = params.roomId;
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [myHand, setMyHand] = useState<Card[]>([]);
  const [wildColor, setWildColor] = useState<"red"|"yellow"|"green"|"blue">("red");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/games/rooms/${roomId}`, { cache: "no-store" });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || "Room tidak dapat dimuat.");
    setRoom(json.data.room);
    setPlayers(json.data.players ?? []);
    setCurrentUserId(json.data.current_user_id ?? "");
    setMyHand(json.data.my_hand ?? []);
  }, [roomId]);

  useEffect(() => {
    let alive = true;
    void refresh().catch((err: unknown) => {
      if (alive) setError(err instanceof Error ? err.message : "Room gagal dimuat.");
    }).finally(() => { if (alive) setLoading(false); });
    const supabase = createClient();
    const channel = supabase.channel(`game-room:${roomId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "nexus_game_rooms", filter: `id=eq.${roomId}` }, () => {
        void refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Sinkronisasi gagal."));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "nexus_game_players", filter: `room_id=eq.${roomId}` }, () => {
        void refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Sinkronisasi gagal."));
      })
      .subscribe();
    return () => {
      alive = false;
      void supabase.removeChannel(channel);
    };
  }, [roomId, refresh]);

  const state = room?.state ?? {};
  const gameStarted = Boolean(state.hand_counts);
  const playerOrder = state.players ?? [];
  const currentPlayerId = playerOrder.length ? playerOrder[state.turn_index ?? 0] : "";
  const isMyTurn = currentPlayerId === currentUserId;
  const isHost = room?.created_by === currentUserId;
  const discardTop = state.discard_pile?.[state.discard_pile.length - 1] ?? null;
  const counts = state.hand_counts ?? {};
  const isFinished = room?.status === "finished" || state.phase === "finished";
  const pendingName = players.find(player => player.user_id === state.uno_pending)?.user_id.slice(0,8);
  const lastMove = useMemo(() => {
    const move = state.last_action;
    if (!move) return "";
    if (move.type === "start") return "Kartu sudah dibagikan. Permainan dimulai!";
    if (move.type === "play") return `Kartu ${valueNames[move.card?.value ?? ""] ?? move.card?.value ?? ""} dimainkan.`;
    if (move.type === "draw") return "Kartu diambil dari draw pile.";
    if (move.type === "pass") return "Giliran dilewati.";
    if (move.type === "catch_uno") return "Pemain terkena penalti 2 kartu.";
    if (move.type === "win") return "Permainan selesai!";
    return "";
  }, [state.last_action]);

  const act = async (action: "start"|"play"|"draw"|"pass"|"call_uno"|"catch_uno", card?: Card) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/games/rooms/${roomId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(card ? { card_id: card.id } : {}),
          ...(card?.color === "wild" ? { color: wildColor } : {})
        })
      });
      const json = await response.json();
      if (!response.ok) {
        const reason = String(json.message || json.error || "");
        const labels: Record<string,string> = {
          NOT_YOUR_TURN: "Belum giliranmu.",
          PLAYABLE_CARD_EXISTS: "Kamu masih punya kartu yang bisa dimainkan.",
          CARD_NOT_PLAYABLE: "Kartu itu tidak cocok dengan kartu terakhir.",
          ONLY_DRAWN_CARD_CAN_BE_PLAYED: "Setelah mengambil kartu, hanya kartu itu yang boleh dimainkan.",
          DRAW_BEFORE_PASS: "Ambil satu kartu dulu sebelum melewati giliran.",
          CATCH_UNO_FIRST: "Tangkap UNO yang belum dipanggil terlebih dahulu.",
          UNO_NEEDS_2_TO_4_PLAYERS: "UNO membutuhkan 2 sampai 4 pemain.",
          GAME_ALREADY_STARTED: "Permainan sudah dimulai.",
          ONLY_HOST_CAN_START: "Hanya pembuat room yang bisa memulai."
        };
        const found = Object.keys(labels).find(key => reason.includes(key));
        throw new Error(found ? labels[found] : reason || "Aksi permainan gagal.");
      }
      await refresh();
      if (action === "start") setNotice("UNO dimulai! Semoga beruntung.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Aksi gagal.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <main className="grid min-h-screen place-items-center font-bold">Memuat room...</main>;
  if (!room) return <main className="p-8"><p>{error || "Room tidak ditemukan."}</p><Link href="/arcade" className="underline">Kembali ke Arcade</Link></main>;

  const validStart = room.game_key === "uno" && !gameStarted && isHost && players.length >= 2;
  const canPlay = isMyTurn && !isFinished && !busy;
  const canCatch = Boolean(state.uno_pending && !state.uno_called && isMyTurn && state.uno_pending !== currentUserId);

  return (
    <main className="min-h-screen bg-[#f7f7f4] p-4 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <Link href="/arcade" className="font-black">← Arcade</Link>
          <span className="text-xs font-black tracking-widest text-[#9747FF]">NEXUS ARCADE</span>
        </header>

        <section className="brutal-card bg-[#FFE14A] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-black tracking-widest">INVITE CODE</p>
              <h1 className="mt-1 text-4xl font-black tracking-[.2em]">{room.join_code}</h1>
              <p className="mt-2 text-sm font-bold">{room.game_key.replace("_"," ").toUpperCase()} · {room.is_public ? "Public" : "Private"} · {room.status.toUpperCase()}</p>
            </div>
            <button className="rounded-xl border-2 border-black bg-white px-4 py-3 text-xs font-black shadow-[3px_3px_0_0_#171717]"
              onClick={() => navigator.clipboard.writeText(room.join_code)}>Salin kode</button>
          </div>
        </section>

        {room.game_key === "uno" && (
          <section className="mt-6 space-y-5">
            {!gameStarted && (
              <div className="brutal-card bg-white p-5 sm:p-6">
                <h2 className="text-2xl font-black">Meja UNO</h2>
                <p className="mt-2 text-sm text-zinc-600">Pemain bergabung melalui kode room. Host dapat memulai saat minimal dua pemain sudah masuk.</p>
                {validStart && <button disabled={busy} onClick={() => act("start")} className="mt-5 rounded-xl border-2 border-black bg-[#B8F34A] px-6 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717] disabled:opacity-50">{busy ? "Memulai..." : "Mulai UNO"}</button>}
                {!isHost && <p className="mt-4 text-xs font-bold text-zinc-500">Menunggu host memulai permainan...</p>}
                {players.length < 2 && <p className="mt-4 text-xs font-bold text-zinc-500">Butuh minimal satu pemain lain untuk memulai.</p>}
              </div>
            )}

            {gameStarted && (
              <div className="brutal-card overflow-hidden bg-[#171717] p-4 text-white sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black tracking-[.2em] text-[#B8F34A]">UNO TABLE</p>
                    <h2 className="mt-1 text-3xl font-black">{isFinished ? "Permainan Selesai" : isMyTurn ? "Giliran Kamu!" : "Tunggu Giliran"}</h2>
                  </div>
                  <div className="rounded-xl border-2 border-white/30 bg-black px-4 py-2 text-xs font-black">
                    {isFinished ? "FINISHED" : `REV. ${room.revision}`}
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                  <div className="rounded-xl border-2 border-white/20 bg-white/5 p-4">
                    <p className="text-[10px] font-black tracking-widest text-zinc-400">WARNA AKTIF</p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className={`size-6 rounded-full border-2 border-white ${colorClass[(state.current_color as Card["color"]) || "wild"]}`} />
                      <span className="font-black">{colorNames[state.current_color ?? ""] ?? "—"}</span>
                    </div>
                  </div>
                  <div className="rounded-2xl border-2 border-white/20 bg-black px-8 py-5 text-center">
                    <p className="text-[10px] font-black tracking-widest text-zinc-400">KARTU TERAKHIR</p>
                    {discardTop && <div className="mt-3 flex justify-center"><CardFace card={discardTop} disabled /></div>}
                  </div>
                  <div className="rounded-xl border-2 border-white/20 bg-white/5 p-4">
                    <p className="text-[10px] font-black tracking-widest text-zinc-400">ARAH PERMAINAN</p>
                    <p className="mt-2 text-2xl font-black">{state.direction === -1 ? "↶" : "↷"}</p>
                    <p className="text-xs text-zinc-400">{state.direction === -1 ? "Berlawanan jarum jam" : "Searah jarum jam"}</p>
                  </div>
                </div>

                <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {players.map(player => {
                    const isTurn = player.user_id === currentPlayerId;
                    return (
                      <div key={player.user_id} className={`rounded-xl border-2 p-3 ${isTurn ? "border-[#FFE14A] bg-[#FFE14A] text-black" : "border-white/20 bg-white/5"}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-black">{player.user_id === currentUserId ? "KAMU" : `Pemain ${player.seat + 1}`}</span>
                          {isTurn && <span className="rounded-md border border-black px-2 py-1 text-[9px] font-black">GILIRAN</span>}
                        </div>
                        <p className="mt-2 text-xl font-black">{counts[player.user_id] ?? "—"} <span className="text-xs">kartu</span></p>
                        {state.uno_pending === player.user_id && <p className="mt-1 text-[10px] font-black">{state.uno_called ? "UNO DIPANGGIL" : "UNO BELUM DIPANGGIL"}</p>}
                      </div>
                    );
                  })}
                </div>

                {state.uno_pending && (
                  <div className="mt-4 rounded-xl border-2 border-[#FFE14A] bg-[#3b3214] p-3 text-sm font-bold text-[#FFE14A]">
                    {state.uno_called ? "UNO berhasil dipanggil!" : `Pemain ${pendingName ?? ""} belum memanggil UNO. Tangkap sebelum gilirannya lewat!`}
                  </div>
                )}

                {isFinished && state.winner && (
                  <div className="mt-5 rounded-2xl border-2 border-black bg-[#B8F34A] p-5 text-center text-black">
                    <p className="text-xs font-black tracking-widest">PEMENANG</p>
                    <h3 className="mt-1 text-3xl font-black">{state.winner === currentUserId ? "KAMU MENANG!" : `Pemain ${players.find(p => p.user_id === state.winner)?.seat !== undefined ? (players.find(p => p.user_id === state.winner)!.seat + 1) : ""} MENANG`}</h3>
                  </div>
                )}

                <div className="mt-6 rounded-2xl border-2 border-white/20 bg-white/5 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-black tracking-widest text-[#B8F34A]">KARTU KAMU</p>
                      <p className="mt-1 text-sm text-zinc-300">{myHand.length} kartu di tangan</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select value={wildColor} onChange={event => setWildColor(event.target.value as typeof wildColor)} aria-label="Pilih warna Wild" className="rounded-lg border-2 border-black bg-white px-2 py-2 text-xs font-bold text-black">
                        <option value="red">Merah</option><option value="yellow">Kuning</option><option value="green">Hijau</option><option value="blue">Biru</option>
                      </select>
                      {state.uno_pending === currentUserId && !state.uno_called && <button disabled={busy || isFinished} onClick={() => act("call_uno")} className="rounded-lg border-2 border-black bg-[#FFE14A] px-3 py-2 text-xs font-black text-black disabled:opacity-40">UNO!</button>}
                      {canCatch && <button disabled={busy} onClick={() => act("catch_uno")} className="rounded-lg border-2 border-black bg-[#FF5CA8] px-3 py-2 text-xs font-black text-black disabled:opacity-40">Tangkap UNO (+2)</button>}
                    </div>
                  </div>

                  <div className="mt-5 flex min-h-40 gap-3 overflow-x-auto px-1 pb-4 pt-2">
                    {myHand.map(card => (
                      <CardFace key={card.id} card={card}
                        disabled={!canPlay || (!isMyTurn)}
                        onClick={() => act("play",card)} />
                    ))}
                    {!myHand.length && <p className="my-auto text-sm text-zinc-400">{isFinished ? "Kartu sudah habis." : "Kartu belum dibagikan."}</p>}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-white/20 pt-4">
                    <button disabled={!canPlay || state.has_drawn} onClick={() => act("draw")} className="rounded-xl border-2 border-black bg-[#397BFF] px-5 py-3 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40">Ambil Kartu</button>
                    <button disabled={!canPlay || !state.has_drawn} onClick={() => act("pass")} className="rounded-xl border-2 border-black bg-[#FFE14A] px-5 py-3 text-xs font-black text-black disabled:cursor-not-allowed disabled:opacity-40">Lewati Giliran</button>
                    <button disabled={busy || isFinished} onClick={() => refresh().catch(err => setError(err.message))} className="rounded-xl border-2 border-white/30 bg-black px-4 py-3 text-xs font-black text-white">Refresh</button>
                  </div>
                  <p className="mt-3 text-[10px] leading-5 text-zinc-400">Server memeriksa giliran, kecocokan kartu, dan penalti. Setelah mengambil kartu, kamu hanya bisa memainkan kartu yang baru diambil atau melewati giliran.</p>
                </div>
              </div>
            )}

            {notice && <p role="status" className="rounded-xl border-2 border-black bg-[#B8F34A] p-3 text-sm font-black text-black">{notice}</p>}
          </section>
        )}

        {room.game_key !== "uno" && (
          <section className="brutal-card mt-6 bg-white p-6">
            <h2 className="text-2xl font-black">Lobby {room.game_key.replace("_"," ").toUpperCase()}</h2>
            <p className="mt-2 text-sm text-zinc-600">Lobby dan sistem undangan sudah tersedia. Mesin aturan permainan ini masih dalam tahap pengerjaan.</p>
          </section>
        )}

        {room.game_key === "uno" && !gameStarted && (
          <section className="brutal-card mt-6 bg-white p-5">
            <h2 className="text-xl font-black">Pemain di room</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {Array.from({ length: room.max_players }, (_, seat) => {
                const player = players.find(item => item.seat === seat);
                return <div key={seat} className="rounded-xl border-2 border-black bg-zinc-50 p-4">
                  <p className="text-xs font-black text-zinc-500">SEAT {seat + 1}</p>
                  <p className="mt-2 break-all text-sm font-bold">{player ? player.user_id === currentUserId ? "Kamu" : player.user_id.slice(0,8) + "…" : "Menunggu pemain"}</p>
                </div>;
              })}
            </div>
          </section>
        )}

        {error && <p role="alert" className="mt-4 rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">{error}</p>}
      </div>
    </main>
  );
}
