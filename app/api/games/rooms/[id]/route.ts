import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: room, error } = await supabase.from("nexus_game_rooms")
    .select("id,game_key,status,is_public,max_players,join_code,state,revision,created_by,created_at")
    .eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: "ROOM_READ_FAILED", message: error.message }, { status: 403 });
  if (!room) return NextResponse.json({ error: "ROOM_NOT_FOUND" }, { status: 404 });

  const { data: membership, error: membershipError } = await supabase.from("nexus_game_players")
    .select("user_id").eq("room_id", id).eq("user_id", user.id).maybeSingle();
  if (membershipError) return NextResponse.json({ error: "ROOM_ACCESS_CHECK_FAILED" }, { status: 500 });
  const isRoomPlayer = Boolean(membership) || room.created_by === user.id;
  if (!room.is_public && !isRoomPlayer) {
    return NextResponse.json({ error: "PRIVATE_ROOM_ACCESS_DENIED" }, { status: 403 });
  }

  const { data: players, error: playersError } = await supabase.from("nexus_game_players")
    .select("user_id,seat,joined_at").eq("room_id", id).order("seat");
  if (playersError) return NextResponse.json({ error: "PLAYER_LIST_FAILED", message: playersError.message }, { status: 403 });

  let myHand: unknown[] = [];
  const state = { ...(room.state as Record<string, unknown>) };
  delete state.hands;
  delete state.draw_pile;

  if (room.game_key === "uno" && state.hand_counts) {
    const { data: privateHand, error: handError } = await supabase.from("nexus_uno_private_hands")
      .select("hand").eq("room_id", id).eq("user_id", user.id).maybeSingle();
    if (handError) return NextResponse.json({ error: "UNO_PRIVATE_HAND_READ_FAILED", message: handError.message }, { status: 500 });
    myHand = (privateHand?.hand as unknown[] | null) ?? [];
  }

  return NextResponse.json({
    data: {
      room: { ...room, state },
      players: players ?? [],
      current_user_id: user.id,
      my_hand: myHand
    }
  });
}
