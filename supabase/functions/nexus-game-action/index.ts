import { createClient } from "npm:@supabase/supabase-js@2";
import { Chess } from "npm:chess.js@1.4.0";

const corsHeaders = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function reply(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders });
}

function rollDie() {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return (bytes[0] % 6) + 1;
}

function ludoGlobalSquare(seat: number, pos: number) {
  const offsets = [0, 13, 26, 39];
  return (offsets[seat] + pos) % 52;
}

function ludoLegalTokens(tokens: number[], die: number) {
  return tokens.map((pos, index) => {
    if (pos === 57) return -1;
    if (pos === -1) return die === 6 ? index : -1;
    return pos + die <= 57 ? index : -1;
  }).filter(index => index >= 0);
}

const LUDO_SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const SNAKES: Record<number, number> = { 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78 };
const LADDERS: Record<number, number> = { 4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91 };

function chessLegalMoves(chess: Chess) {
  return chess.moves({ verbose: true }).map(move => ({
    from: move.from, to: move.to, promotion: move.promotion ?? null, san: move.san
  }));
}

function chessResult(chess: Chess) {
  if (chess.isCheckmate()) return { result: "checkmate", winner_color: chess.turn() === "w" ? "b" : "w" };
  if (chess.isStalemate()) return { result: "stalemate", winner_color: null };
  if (chess.isThreefoldRepetition()) return { result: "threefold_repetition", winner_color: null };
  if (chess.isInsufficientMaterial()) return { result: "insufficient_material", winner_color: null };
  if (chess.isDraw()) return { result: "draw", winner_color: null };
  return null;
}

async function handle(req: Request) {
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    return reply(503, { error: "GAME_ENGINE_NOT_CONFIGURED" });
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return reply(401, { error: "UNAUTHORIZED" });

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) return reply(401, { error: "UNAUTHORIZED" });

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "INVALID_JSON" });
  }

  const roomId = typeof body.room_id === "string" ? body.room_id : "";
  const action = typeof body.action === "string" ? body.action : "";
  const allowedActions = ["start", "move", "roll"];
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(roomId)) {
    return reply(400, { error: "INVALID_ROOM_ID" });
  }
  if (!allowedActions.includes(action)) return reply(400, { error: "INVALID_ACTION" });

  const { data: room, error: roomError } = await admin.from("nexus_game_rooms")
    .select("id,game_key,status,state,revision,created_by,max_players")
    .eq("id", roomId).maybeSingle();
  if (roomError) return reply(500, { error: "ROOM_READ_FAILED" });
  if (!room) return reply(404, { error: "ROOM_NOT_FOUND" });

  if (!["chess", "ludo", "snakes_ladders"].includes(room.game_key)) {
    return reply(400, { error: "UNSUPPORTED_GAME" });
  }

  const { data: players, error: playersError } = await admin.from("nexus_game_players")
    .select("user_id,seat").eq("room_id", roomId).order("seat", { ascending: true });
  if (playersError) return reply(500, { error: "PLAYERS_READ_FAILED" });
  const ids = (players ?? []).map(player => player.user_id as string);
  if (!ids.includes(authData.user.id)) return reply(403, { error: "NOT_A_ROOM_PLAYER" });

  const currentState = room.state && typeof room.state === "object"
    ? structuredClone(room.state) as Record<string, unknown> : {};
  let nextState: Record<string, unknown> = currentState;
  let nextStatus = room.status as string;
  const userId = authData.user.id;

  if (action === "start") {
    if (room.created_by !== userId) return reply(403, { error: "ONLY_HOST_CAN_START" });
    if (currentState.players && Array.isArray(currentState.players) && currentState.players.length) {
      return reply(409, { error: "GAME_ALREADY_STARTED" });
    }
    if (ids.length < 2 || ids.length > 4) return reply(409, { error: "GAME_NEEDS_2_TO_4_PLAYERS" });

    if (room.game_key === "chess") {
      if (ids.length !== 2) return reply(409, { error: "CHESS_NEEDS_EXACTLY_2_PLAYERS" });
      const chess = new Chess();
      nextState = {
        phase: "playing",
        players: ids,
        player_colors: { [ids[0]]: "w", [ids[1]]: "b" },
        fen: chess.fen(),
        pgn: "",
        moves: [],
        legal_moves: chessLegalMoves(chess),
        turn_color: "w",
        last_move: null,
        result: null,
        winner: null
      };
    } else if (room.game_key === "ludo") {
      const positions: Record<string, number[]> = {};
      const colors: Record<string, string> = {};
      ids.forEach((id, index) => {
        positions[id] = [-1, -1, -1, -1];
        colors[id] = ["red", "blue", "yellow", "green"][index];
      });
      nextState = {
        phase: "playing", players: ids, positions, player_colors: colors,
        turn_index: 0, direction: "clockwise", last_roll: null,
        legal_tokens: [], awaiting_move: false, winner: null, last_action: null
      };
    } else {
      const positions: Record<string, number> = {};
      ids.forEach(id => { positions[id] = 0; });
      nextState = {
        phase: "playing", players: ids, positions, turn_index: 0,
        last_roll: null, last_action: null, winner: null
      };
    }
    nextStatus = "playing";
  } else {
    if (room.status !== "playing" || currentState.phase !== "playing") {
      return reply(409, { error: "GAME_NOT_ACTIVE" });
    }
    const statePlayers = Array.isArray(currentState.players) ? currentState.players as string[] : [];
    if (!statePlayers.includes(userId)) return reply(403, { error: "NOT_A_GAME_PLAYER" });

    if (room.game_key === "chess") {
      if (action !== "move") return reply(400, { error: "CHESS_ACTION_MUST_BE_MOVE" });
      const colors = currentState.player_colors as Record<string, string>;
      const fen = typeof currentState.fen === "string" ? currentState.fen : "";
      const chess = new Chess(fen);
      const color = colors[userId];
      if (!color || color !== chess.turn()) return reply(409, { error: "NOT_YOUR_TURN" });
      const from = typeof body.from === "string" ? body.from : "";
      const to = typeof body.to === "string" ? body.to : "";
      const promotion = typeof body.promotion === "string" ? body.promotion : "q";
      if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to) || !["q","r","b","n"].includes(promotion)) {
        return reply(400, { error: "INVALID_CHESS_MOVE" });
      }
      let move;
      try {
        move = chess.move({ from, to, promotion });
      } catch {
        move = null;
      }
      if (!move) return reply(409, { error: "ILLEGAL_CHESS_MOVE", legal_moves: chessLegalMoves(chess) });
      const result = chessResult(chess);
      const winnerId = result?.winner_color
        ? Object.entries(colors).find((entry) => entry[1] === result.winner_color)?.[0] ?? null
        : null;
      const moves = Array.isArray(currentState.moves) ? [...currentState.moves, move.san] : [move.san];
      nextStatus = result ? "finished" : "playing";
      nextState = {
        ...currentState,
        phase: result ? "finished" : "playing",
        fen: chess.fen(),
        pgn: chess.pgn(),
        moves,
        legal_moves: result ? [] : chessLegalMoves(chess),
        turn_color: chess.turn(),
        last_move: { from: move.from, to: move.to, san: move.san, color },
        result: result?.result ?? null,
        winner: winnerId
      };
    } else if (room.game_key === "ludo") {
      const positions = structuredClone(currentState.positions as Record<string, number[]>);
      const turnIndex = Number(currentState.turn_index ?? 0);
      const currentId = statePlayers[turnIndex];
      if (currentId !== userId) return reply(409, { error: "NOT_YOUR_TURN" });

      if (action === "roll") {
        if (currentState.awaiting_move) return reply(409, { error: "MOVE_A_TOKEN_FIRST" });
        const die = rollDie();
        const legal = ludoLegalTokens(positions[userId] ?? [-1,-1,-1,-1], die);
        if (legal.length === 0) {
          nextState = {
            ...currentState, last_roll: die, awaiting_move: false, legal_tokens: [],
            turn_index: die === 6 ? turnIndex : (turnIndex + 1) % statePlayers.length,
            last_action: { type: "roll_no_move", by: userId, die }
          };
        } else {
          nextState = {
            ...currentState, last_roll: die, awaiting_move: true, legal_tokens: legal,
            last_action: { type: "roll", by: userId, die }
          };
        }
      } else {
        if (!currentState.awaiting_move) return reply(409, { error: "ROLL_DICE_FIRST" });
        const tokenIndex = Number(body.token_index);
        const die = Number(currentState.last_roll);
        if (!Number.isInteger(tokenIndex) || tokenIndex < 0 || tokenIndex > 3) return reply(400, { error: "INVALID_TOKEN_INDEX" });
        const legal = currentState.legal_tokens as number[];
        if (!legal.includes(tokenIndex)) return reply(409, { error: "TOKEN_MOVE_NOT_ALLOWED" });
        const ownTokens = positions[userId] ?? [-1,-1,-1,-1];
        const oldPos = ownTokens[tokenIndex];
        const newPos = oldPos === -1 ? 0 : oldPos + die;
        if (newPos > 57) return reply(409, { error: "MOVE_EXCEEDS_HOME" });
        ownTokens[tokenIndex] = newPos;
        positions[userId] = ownTokens;
        const captured: string[] = [];
        if (newPos >= 0 && newPos <= 51) {
          const square = ludoGlobalSquare(turnIndex, newPos);
          if (!LUDO_SAFE.has(square)) {
            statePlayers.forEach((otherId, seat) => {
              if (otherId === userId) return;
              const opponentTokens = positions[otherId] ?? [-1,-1,-1,-1];
              opponentTokens.forEach((opponentPos, index) => {
                if (opponentPos >= 0 && opponentPos <= 51 && ludoGlobalSquare(seat, opponentPos) === square) {
                  opponentTokens[index] = -1;
                  captured.push(otherId + ":" + index);
                }
              });
              positions[otherId] = opponentTokens;
            });
          }
        }
        const won = ownTokens.every(pos => pos === 57);
        const nextTurn = die === 6 ? turnIndex : (turnIndex + 1) % statePlayers.length;
        nextStatus = won ? "finished" : "playing";
        nextState = {
          ...currentState, phase: won ? "finished" : "playing", positions,
          last_roll: null, awaiting_move: false, legal_tokens: [],
          turn_index: nextTurn, winner: won ? userId : null,
          last_action: { type: "move", by: userId, token_index: tokenIndex, from: oldPos, to: newPos, die, captured }
        };
      }
    } else {
      if (action !== "roll") return reply(400, { error: "SNAKES_LADDERS_ACTION_MUST_BE_ROLL" });
      const turnIndex = Number(currentState.turn_index ?? 0);
      if (statePlayers[turnIndex] !== userId) return reply(409, { error: "NOT_YOUR_TURN" });
      const positions = structuredClone(currentState.positions as Record<string, number>);
      const die = rollDie();
      const before = positions[userId] ?? 0;
      const stepped = before + die;
      if (stepped <= 100) {
        let after = stepped;
        let transition = "normal";
        if (SNAKES[stepped]) { after = SNAKES[stepped]; transition = "snake"; }
        else if (LADDERS[stepped]) { after = LADDERS[stepped]; transition = "ladder"; }
        positions[userId] = after;
        const won = after === 100;
        nextStatus = won ? "finished" : "playing";
        nextState = {
          ...currentState, phase: won ? "finished" : "playing", positions,
          turn_index: won ? turnIndex : (turnIndex + 1) % statePlayers.length,
          last_roll: die, winner: won ? userId : null,
          last_action: { type: "roll", by: userId, die, before, stepped, after, transition }
        };
      } else {
        nextState = {
          ...currentState, turn_index: (turnIndex + 1) % statePlayers.length,
          last_roll: die, last_action: { type: "roll", by: userId, die, before, stepped: before, after: before, transition: "too_high" }
        };
      }
    }
  }

  const expectedRevision = Number(room.revision ?? 0);
  const { data: saved, error: saveError } = await admin.from("nexus_game_rooms")
    .update({
      state: nextState,
      status: nextStatus,
      revision: expectedRevision + 1,
      updated_at: new Date().toISOString()
    })
    .eq("id", roomId)
    .eq("revision", expectedRevision)
    .select("id,game_key,status,state,revision")
    .maybeSingle();
  if (saveError) return reply(500, { error: "GAME_SAVE_FAILED", message: saveError.message });
  if (!saved) return reply(409, { error: "GAME_STATE_CHANGED", message: "Permainan berubah. Muat ulang lalu coba lagi." });

  return reply(200, { data: saved, current_user_id: userId });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "METHOD_NOT_ALLOWED" });
  try {
    return await handle(req);
  } catch (error) {
    return reply(500, {
      error: "GAME_ENGINE_ERROR",
      message: error instanceof Error ? error.message : "Unexpected game engine error"
    });
  }
});
