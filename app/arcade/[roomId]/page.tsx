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
  last_action?: { type?: string; by?: string; penalty?: number; card?: Card; die?: number; before?: number; after?: number; transition?: string };
  fen?: string;
  pgn?: string;
  player_colors?: Record<string, string>;
  turn_color?: string;
  moves?: string[];
  last_move?: { from: string; to: string; san: string; color: string } | null;
  result?: string | null;
  positions?: Record<string, number[] | number>;
  legal_tokens?: number[];
  awaiting_move?: boolean;
  last_roll?: number | null;
};
type Room = {
  id: string; game_key: string; status: string; is_public: boolean;
  max_players: number; join_code: string; state: GameState;
  revision: number; created_by: string;
};
type Player = { user_id: string; seat: number; joined_at: string };

const CHESS_GLYPHS: Record<string,string> = {
  K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙",
  k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟"
};
const SNAKE_CELLS: Record<number,number> = {17:7,54:34,62:19,64:60,87:24,93:73,95:75,99:78};
const LADDER_CELLS: Record<number,number> = {4:14,9:31,20:38,28:84,40:59,51:67,63:81,71:91};
const SNAKE_BOARD = Array.from({length:100},(_,index) => {
  const rowFromTop = Math.floor(index/10);
  const col = index%10;
  const rowFromBottom = 9-rowFromTop;
  return rowFromBottom*10 + (rowFromBottom%2===0 ? col+1 : 10-col);
});

function fenSquares(fen: string) {
  const rows = (fen.split(" ")[0] ?? "").split("/");
  const cells: Array<{square:string;piece:string|null;color:"w"|"b"|null}> = [];
  rows.forEach((row,rowIndex) => {
    let file = 0;
    for (const token of row) {
      if (/^[1-8]$/.test(token)) {
        file += Number(token);
      } else {
        const square = String.fromCharCode(97+file) + String(8-rowIndex);
        cells.push({square,piece:token,color:token===token.toUpperCase()?"w":"b"});
        file += 1;
      }
    }
    while (file < 8) {
      cells.push({square:String.fromCharCode(97+file)+String(8-rowIndex),piece:null,color:null});
      file += 1;
    }
  });
  const map = new Map(cells.map(cell=>[cell.square,cell]));
  return Array.from({length:64},(_,index)=>{
    const square=String.fromCharCode(97+(index%8))+String(8-Math.floor(index/8));
    return map.get(square) ?? {square,piece:null,color:null};
  });
}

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
  const [selectedChessSquare, setSelectedChessSquare] = useState("");
  const [promotionPending, setPromotionPending] = useState<{from:string;to:string}|null>(null);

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
  const otherGameStarted = room?.game_key === "chess"
    ? Boolean(state.fen)
    : room?.game_key === "ludo"
      ? Boolean(state.positions && Array.isArray(state.players) && state.awaiting_move !== undefined)
      : room?.game_key === "snakes_ladders"
        ? Boolean(state.positions && Array.isArray(state.players) && state.last_action !== undefined)
        : false;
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

  const otherAction = async (action: "start"|"move"|"roll", extra: Record<string,unknown> = {}) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/games/rooms/${roomId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra })
      });
      const json = await response.json();
      if (!response.ok) {
        const reason = String(json.message || json.error || "");
        const labels: Record<string,string> = {
          ONLY_HOST_CAN_START: "Hanya host yang bisa memulai.",
          GAME_NEEDS_2_TO_4_PLAYERS: "Game membutuhkan 2 sampai 4 pemain.",
          CHESS_NEEDS_EXACTLY_2_PLAYERS: "Catur membutuhkan tepat 2 pemain. Atur kapasitas room menjadi 2.",
          NOT_YOUR_TURN: "Belum giliranmu.",
          ILLEGAL_CHESS_MOVE: "Langkah catur itu tidak sah.",
          MOVE_A_TOKEN_FIRST: "Pindahkan token yang tersedia terlebih dahulu.",
          ROLL_DICE_FIRST: "Lempar dadu dulu.",
          TOKEN_MOVE_NOT_ALLOWED: "Token tersebut belum bisa dipindahkan.",
          GAME_STATE_CHANGED: "Room berubah. Data sudah dimuat ulang."
        };
        const found = Object.keys(labels).find(key => reason.includes(key));
        throw new Error(found ? labels[found] : reason || "Aksi permainan gagal.");
      }
      setSelectedChessSquare("");
      setPromotionPending(null);
      await refresh();
      if (action === "start") setNotice("Permainan dimulai. Selamat bermain!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Aksi gagal.");
    } finally {
      setBusy(false);
    }
  };

  const chessColor = state.player_colors?.[currentUserId] ?? "";
  const isMyChessTurn = Boolean(chessColor && chessColor === state.turn_color && !isFinished);
  const chessBoard = state.fen ? fenSquares(state.fen) : [];
  const ludoPositions = (state.positions ?? {}) as Record<string, number[] | number>;
  const ownLudoTokens = Array.isArray(ludoPositions[currentUserId]) ? ludoPositions[currentUserId] as number[] : [-1,-1,-1,-1];
  const ludoLegalTokens = state.legal_tokens ?? [];
  const ludoTurnId = playerOrder[state.turn_index ?? 0] ?? "";
  const isMyLudoTurn = ludoTurnId === currentUserId && !isFinished;
  const snakeTurnId = playerOrder[state.turn_index ?? 0] ?? "";
  const isMySnakeTurn = snakeTurnId === currentUserId && !isFinished;
  const snakePositions = ludoPositions as Record<string, number[] | number>;

  const chessSquareClick = (square: string, piece: string | null, pieceColor: "w"|"b"|null) => {
    if (!isMyChessTurn || busy) return;
    if (!selectedChessSquare) {
      if (piece && pieceColor === chessColor) setSelectedChessSquare(square);
      return;
    }
    if (piece && pieceColor === chessColor) {
      setSelectedChessSquare(square);
      return;
    }
    const selectedPiece = chessBoard.find(cell => cell.square === selectedChessSquare)?.piece;
    const promotionRank = chessColor === "w" ? "8" : "1";
    if (selectedPiece?.toLowerCase() === "p" && square.endsWith(promotionRank)) {
      setPromotionPending({from:selectedChessSquare,to:square});
      return;
    }
    void otherAction("move",{from:selectedChessSquare,to:square,promotion:"q"});
  };

  const performPromotion = (promotion:"q"|"r"|"b"|"n") => {
    if (!promotionPending) return;
    void otherAction("move",{...promotionPending,promotion});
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
          <section className="mt-6 space-y-5">
            {!otherGameStarted && !isFinished && (
              <div className="brutal-card bg-white p-5 sm:p-6">
                <h2 className="text-2xl font-black">Meja {room.game_key.replace("_"," ").toUpperCase()}</h2>
                <p className="mt-2 text-sm text-zinc-600">
                  {room.game_key === "chess"
                    ? "Catur membutuhkan tepat dua pemain. Host memulai permainan setelah kedua kursi terisi."
                    : "Pemain dapat bergabung dari kode room. Host memulai permainan saat minimal dua pemain sudah masuk."}
                </p>
                {isHost && players.length >= 2 && (
                  <button disabled={busy} onClick={() => otherAction("start")}
                    className="mt-5 rounded-xl border-2 border-black bg-[#B8F34A] px-6 py-3 text-sm font-black shadow-[3px_3px_0_0_#171717] disabled:opacity-50">
                    {busy ? "Memulai..." : "Mulai Permainan"}
                  </button>
                )}
                {!isHost && <p className="mt-4 text-xs font-bold text-zinc-500">Menunggu host memulai...</p>}
                {room.game_key === "chess" && players.length > 2 && <p className="mt-3 text-xs font-bold text-[#C0265A]">Kapasitas room berisi lebih dari dua pemain. Buat room Catur dengan kapasitas 2.</p>}
              </div>
            )}

            {room.game_key === "chess" && otherGameStarted && (
              <div className="brutal-card bg-[#171717] p-4 text-white sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black tracking-[.2em] text-[#B8F34A]">CHESS MATCH</p>
                    <h2 className="mt-1 text-3xl font-black">{isFinished ? "Partai Selesai" : isMyChessTurn ? "Giliranmu" : "Lawan sedang berpikir"}</h2>
                    <p className="mt-1 text-xs text-zinc-300">Kamu bermain sebagai {chessColor === "w" ? "Putih" : "Hitam"}.</p>
                  </div>
                  <span className="rounded-lg border-2 border-white/30 bg-black px-3 py-2 text-xs font-black">{state.result ? state.result.replace("_"," ").toUpperCase() : `REV. ${room.revision}`}</span>
                </div>
                <div className="mx-auto mt-5 grid max-w-[min(100%,34rem)] grid-cols-8 overflow-hidden rounded-xl border-4 border-black shadow-[5px_5px_0_0_#9747FF]">
                  {chessBoard.map((cell,index) => {
                    const light = (Math.floor(index/8)+index%8)%2===0;
                    const selected = selectedChessSquare === cell.square;
                    const last = state.last_move?.from === cell.square || state.last_move?.to === cell.square;
                    return (
                      <button key={cell.square} type="button" onClick={() => chessSquareClick(cell.square,cell.piece,cell.color)}
                        className={`relative grid aspect-square place-items-center text-[clamp(1.45rem,6vw,3rem)] leading-none ${light ? "bg-[#F1E6D3] text-black" : "bg-[#916C54] text-white"} ${selected ? "outline outline-4 outline-[#FFE14A] outline-offset-[-4px]" : ""} ${last ? "ring-4 ring-inset ring-[#B8F34A]/70" : ""}`}>
                        {cell.piece ? CHESS_GLYPHS[cell.piece] : ""}
                        <span className="absolute bottom-0.5 right-0.5 text-[7px] font-black opacity-60">{cell.square}</span>
                      </button>
                    );
                  })}
                </div>
                {promotionPending && (
                  <div className="mx-auto mt-4 max-w-[min(100%,34rem)] rounded-xl border-2 border-[#FFE14A] bg-[#2b2b2b] p-3">
                    <p className="text-sm font-black">Pilih promosi pion:</p>
                    <div className="mt-2 flex gap-2">
                      {(["q","r","b","n"] as const).map(piece => <button key={piece} onClick={() => performPromotion(piece)} disabled={busy} className="flex-1 rounded-lg border-2 border-black bg-[#FFE14A] py-2 font-black text-black">{({q:"Ratu",r:"Benteng",b:"Gajah",n:"Kuda"})[piece]}</button>)}
                    </div>
                  </div>
                )}
                {state.result && <div className="mt-5 rounded-xl border-2 border-black bg-[#B8F34A] p-4 text-center font-black text-black">{state.winner === currentUserId ? "KAMU MENANG!" : state.winner ? "PUTIH / HITAM MENANG" : "HASIL SERI"}</div>}
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border-2 border-white/20 bg-white/5 p-3"><p className="text-xs font-black text-zinc-400">LANGKAH TERAKHIR</p><p className="mt-1 font-bold">{state.last_move?.san ?? "Belum ada"}</p></div>
                  <div className="rounded-xl border-2 border-white/20 bg-white/5 p-3"><p className="text-xs font-black text-zinc-400">RIWAYAT LANGKAH</p><p className="mt-1 break-words text-xs">{(state.moves ?? []).slice(-12).join(" · ") || "Mulai partai"}</p></div>
                </div>
                <p className="mt-4 text-center text-[10px] text-zinc-400">Langkah, skak, rokade, en passant, promosi, dan hasil partai divalidasi di server.</p>
              </div>
            )}

            {room.game_key === "ludo" && otherGameStarted && (
              <div className="brutal-card bg-[#171717] p-4 text-white sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="text-xs font-black tracking-[.2em] text-[#B8F34A]">LUDO MATCH</p><h2 className="mt-1 text-3xl font-black">{isFinished ? "Selesai" : isMyLudoTurn ? "Giliranmu" : "Menunggu giliran"}</h2></div>
                  <span className="rounded-xl border-2 border-white/25 bg-black px-4 py-2 text-xs font-black">{state.last_roll ? `DADU: ${state.last_roll}` : "SIAP"}</span>
                </div>
                {isFinished && <div className="mt-4 rounded-xl border-2 border-black bg-[#B8F34A] p-4 text-center font-black text-black">{state.winner === currentUserId ? "KAMU MENANG!" : "PEMAIN LAIN MENANG"}</div>}
                <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {players.map(player => {
                    const tokens = Array.isArray(ludoPositions[player.user_id]) ? ludoPositions[player.user_id] as number[] : [-1,-1,-1,-1];
                    const palette = ({red:"bg-[#FF5CA8]",blue:"bg-[#397BFF] text-white",yellow:"bg-[#FFE14A] text-black",green:"bg-[#B8F34A] text-black"} as Record<string,string>)[state.player_colors?.[player.user_id] ?? "red"];
                    return <div key={player.user_id} className={`rounded-xl border-2 p-3 ${ludoTurnId === player.user_id ? "border-[#FFE14A] bg-white/10" : "border-white/20 bg-white/5"}`}>
                      <p className="text-xs font-black">{player.user_id === currentUserId ? "KAMU" : `PEMAIN ${player.seat+1}`}</p>
                      <div className="mt-2 flex flex-wrap gap-2">{tokens.map((pos,index)=><span key={index} className={`grid size-8 place-items-center rounded-lg border-2 border-black text-xs font-black ${palette}`}>{pos < 0 ? "•" : pos === 57 ? "🏠" : pos}</span>)}</div>
                    </div>;
                  })}
                </div>
                <div className="mt-5 rounded-2xl border-2 border-white/20 bg-white/5 p-4">
                  <p className="text-xs font-black tracking-widest text-[#B8F34A]">LINTASAN TOKEN</p>
                  <div className="mt-3 grid grid-cols-6 gap-1 sm:grid-cols-10">
                    {Array.from({length:58},(_,pos)=>{
                      const marks=players.flatMap(player=>{
                        const tokens=Array.isArray(ludoPositions[player.user_id])?ludoPositions[player.user_id] as number[]:[];
                        return tokens.map((value,index)=>value===pos?{player,index,color:state.player_colors?.[player.user_id]??"red"}:null).filter(Boolean) as Array<{player:Player;index:number;color:string}>;
                      });
                      return <div key={pos} className={`relative grid aspect-square min-w-0 place-items-center rounded-md border border-white/15 ${pos===57?"bg-[#B8F34A] text-black":pos===0?"bg-[#FFE14A] text-black":"bg-black"}`}>
                        <span className="text-[9px] font-black">{pos===0?"START":pos===57?"HOME":pos}</span>
                        {marks.length>0&&<span className="absolute right-0 top-0 rounded-sm bg-white px-0.5 text-[7px] font-black text-black">{marks.map(m=>m.player.seat+1).join("")}</span>}
                      </div>;
                    })}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <button disabled={!isMyLudoTurn || isFinished || busy || Boolean(state.awaiting_move)} onClick={() => otherAction("roll")}
                      className="rounded-xl border-2 border-black bg-[#FFE14A] px-6 py-3 text-sm font-black text-black disabled:opacity-40">🎲 Lempar Dadu</button>
                    <span className="text-xs text-zinc-300">{state.awaiting_move ? "Pilih token yang legal." : isMyLudoTurn ? "Lempar dadu untuk bergerak." : "Menunggu pemain lain."}</span>
                  </div>
                  {state.awaiting_move && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {ownLudoTokens.map((pos,index)=><button key={index} disabled={!ludoLegalTokens.includes(index)||busy} onClick={()=>otherAction("move",{token_index:index})}
                        className="rounded-xl border-2 border-black bg-[#B8F34A] px-4 py-3 text-xs font-black text-black disabled:opacity-30">Pindahkan token {index+1} {pos===-1?"dari base":`dari ${pos}`}</button>)}
                    </div>
                  )}
                </div>
              </div>
            )}

            {room.game_key === "snakes_ladders" && otherGameStarted && (
              <div className="brutal-card bg-[#171717] p-4 text-white sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="text-xs font-black tracking-[.2em] text-[#B8F34A]">SNAKES & LADDERS</p><h2 className="mt-1 text-3xl font-black">{isFinished ? "Permainan Selesai" : isMySnakeTurn ? "Giliranmu" : "Menunggu pemain lain"}</h2></div>
                  <span className="rounded-xl border-2 border-white/25 bg-black px-4 py-2 text-xs font-black">{state.last_roll ? `DADU: ${state.last_roll}` : "DADU BELUM DILEMPAR"}</span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {players.map(player=>{
                    const pos=typeof snakePositions[player.user_id]==="number"?snakePositions[player.user_id] as number:0;
                    return <div key={player.user_id} className={`rounded-xl border-2 p-3 ${snakeTurnId===player.user_id?"border-[#FFE14A] bg-white/10":"border-white/20 bg-white/5"}`}>
                      <p className="text-[10px] font-black">{player.user_id===currentUserId?"KAMU":`PEMAIN ${player.seat+1}`}</p>
                      <p className="mt-1 text-2xl font-black">{pos}<span className="ml-1 text-xs">/100</span></p>
                    </div>;
                  })}
                </div>
                <div className="mt-5 grid grid-cols-10 gap-1 overflow-hidden rounded-xl border-4 border-black bg-black p-1">
                  {SNAKE_BOARD.map(number=>{
                    const occupants=players.filter(player=>(typeof snakePositions[player.user_id]==="number"?snakePositions[player.user_id]:0)===number);
                    const special=SNAKE_CELLS[number]?"🐍":LADDER_CELLS[number]?"🪜":"";
                    return <div key={number} className={`relative grid aspect-square min-w-0 place-items-center rounded-sm p-0.5 text-black ${number===100?"bg-[#B8F34A]":number===1?"bg-[#FFE14A]":(number+Math.floor(number/10))%2===0?"bg-[#F4E8D0]":"bg-[#B9A68A]"}`}>
                      <span className="text-[clamp(8px,2.2vw,13px)] font-black">{number}</span>
                      {special&&<span className="text-[clamp(8px,2vw,12px)]">{special}</span>}
                      {occupants.length>0&&<span className="absolute bottom-0 right-0 rounded-sm bg-[#9747FF] px-0.5 text-[8px] font-black text-white">{occupants.map(player=>player.seat+1).join("")}</span>}
                    </div>;
                  })}
                </div>
                {state.last_action && <p className="mt-4 rounded-xl border-2 border-white/20 bg-white/5 p-3 text-xs text-zinc-200">{state.last_action.transition==="snake"?"Ular! Turun ke kotak bawah.":state.last_action.transition==="ladder"?"Tangga! Naik ke kotak lebih tinggi.":state.last_action.transition==="too_high"?"Angka dadu terlalu besar untuk mencapai 100.":state.last_action.die?`Dadu menunjukkan ${state.last_action.die}.`:"Permainan dimulai."}</p>}
                {isFinished && <div className="mt-4 rounded-xl border-2 border-black bg-[#B8F34A] p-4 text-center font-black text-black">{state.winner===currentUserId?"KAMU MENANG!":"PEMAIN LAIN MENANG!"}</div>}
                <button disabled={!isMySnakeTurn||isFinished||busy} onClick={()=>otherAction("roll")}
                  className="mt-4 rounded-xl border-2 border-black bg-[#FFE14A] px-6 py-3 text-sm font-black text-black disabled:opacity-40">🎲 Lempar Dadu</button>
              </div>
            )}

            {otherGameStarted && room.game_key === "chess" && players.length !== 2 && (
              <p className="rounded-xl border-2 border-black bg-pink-100 p-3 text-sm font-bold">Catur membutuhkan tepat dua pemain dalam room ini.</p>
            )}

            {!otherGameStarted && !isFinished && (
              <section className="brutal-card bg-white p-5">
                <h3 className="text-xl font-black">Pemain di room</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {Array.from({length:room.max_players},(_,seat)=>{
                    const player=players.find(item=>item.seat===seat);
                    return <div key={seat} className="rounded-xl border-2 border-black bg-zinc-50 p-4"><p className="text-xs font-black text-zinc-500">SEAT {seat+1}</p><p className="mt-2 break-all text-sm font-bold">{player?player.user_id===currentUserId?"Kamu":player.user_id.slice(0,8)+"…":"Menunggu pemain"}</p></div>;
                  })}
                </div>
              </section>
            )}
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
