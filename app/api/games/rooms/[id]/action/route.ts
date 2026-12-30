import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  action: z.enum(["start","play","draw","pass","call_uno","catch_uno","move","roll"]),
  card_id: z.string().min(1).max(80).optional(),
  color: z.enum(["red","yellow","green","blue"]).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  promotion: z.enum(["q","r","b","n"]).optional(),
  token_index: z.number().int().min(0).max(3).optional()
}).strict();

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "INVALID_ROOM_ID" }, { status: 400 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: room, error: roomError } = await supabase.from("nexus_game_rooms")
    .select("game_key").eq("id", id).maybeSingle();
  if (roomError || !room) {
    return NextResponse.json({ error: "ROOM_NOT_FOUND" }, { status: 404 });
  }

  if (room.game_key !== "uno") {
    if (!["chess","ludo","snakes_ladders"].includes(room.game_key)) {
      return NextResponse.json({ error: "UNSUPPORTED_GAME" }, { status: 400 });
    }

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (sessionError || !accessToken) {
      return NextResponse.json({ error: "SESSION_REQUIRED" }, { status: 401 });
    }

    const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!baseUrl || !publicKey) {
      return NextResponse.json({ error: "GAME_ENGINE_NOT_CONFIGURED" }, { status: 503 });
    }

    const engineResponse = await fetch(`${baseUrl}/functions/v1/nexus-game-action`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        apikey: publicKey
      },
      body: JSON.stringify({ ...parsed.data, room_id: id }),
      cache: "no-store"
    });
    const engineJson = await engineResponse.json().catch(() => ({ error: "INVALID_ENGINE_RESPONSE" }));
    return NextResponse.json(engineJson, { status: engineResponse.status });
  }

  if (!["start","play","draw","pass","call_uno","catch_uno"].includes(parsed.data.action)) {
    return NextResponse.json({ error: "INVALID_UNO_ACTION" }, { status: 400 });
  }
  if (parsed.data.action === "play" && !parsed.data.card_id) {
    return NextResponse.json({ error: "CARD_ID_REQUIRED" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("nexus_uno_action", {
    p_room_id: id,
    p_action: parsed.data.action,
    p_card_id: parsed.data.card_id ?? null,
    p_color: parsed.data.color ?? null
  });
  if (error) {
    const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : 409;
    return NextResponse.json({ error: "UNO_ACTION_REJECTED", message: error.message }, { status });
  }

  const state = (data?.state ?? {}) as Record<string, unknown>;
  const { data: privateHand, error: handError } = await supabase.from("nexus_uno_private_hands")
    .select("hand").eq("room_id", id).eq("user_id", user.id).maybeSingle();
  if (handError) {
    return NextResponse.json({ error: "UNO_PRIVATE_HAND_READ_FAILED", message: handError.message }, { status: 500 });
  }

  const safeState = { ...state };
  delete safeState.hands;
  delete safeState.draw_pile;
  return NextResponse.json({
    data: {
      state: safeState,
      my_hand: privateHand?.hand ?? [],
      revision: data?.revision ?? null,
      current_user_id: user.id
    }
  });
}
