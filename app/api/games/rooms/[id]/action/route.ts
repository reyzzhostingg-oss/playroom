import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  action: z.enum(["start","play","draw","pass","call_uno","catch_uno"]),
  card_id: z.string().min(1).max(80).optional(),
  color: z.enum(["red","yellow","green","blue"]).optional()
}).strict();

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "INVALID_ROOM_ID" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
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
