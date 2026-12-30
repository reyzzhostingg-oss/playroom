import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  name: z.string().trim().min(3).max(80),
  game_key: z.enum(["uno","chess","ludo","snakes_ladders"]),
  description: z.string().trim().max(500).default(""),
  max_players: z.number().int().refine(value => [2,4,8,16,32,64].includes(value))
}).strict();

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: tournaments, error } = await supabase.from("nexus_tournaments")
    .select("id,name,game_key,description,max_players,is_public,status,starts_at,created_by,created_at")
    .eq("is_public", true).order("created_at", { ascending: false }).limit(80);
  if (error) return NextResponse.json({ error: "TOURNAMENTS_READ_FAILED", message: error.message }, { status: 500 });

  const ids = (tournaments ?? []).map(item => item.id);
  const { data: registrations, error: registrationError } = ids.length
    ? await supabase.from("nexus_tournament_registrations")
        .select("tournament_id,user_id").in("tournament_id", ids)
    : { data: [], error: null };
  if (registrationError) return NextResponse.json({ error: "REGISTRATIONS_READ_FAILED" }, { status: 500 });

  const map = new Map<string,{count:number;joined:boolean}>();
  for (const item of registrations ?? []) {
    const current = map.get(item.tournament_id) ?? { count: 0, joined: false };
    current.count += 1;
    if (item.user_id === user.id) current.joined = true;
    map.set(item.tournament_id,current);
  }
  return NextResponse.json({
    data: (tournaments ?? []).map(item => ({
      ...item,
      registered_count: map.get(item.id)?.count ?? 0,
      joined: map.get(item.id)?.joined ?? false
    }))
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  const { data, error } = await supabase.rpc("nexus_create_tournament", {
    p_name: parsed.data.name,
    p_game_key: parsed.data.game_key,
    p_description: parsed.data.description,
    p_max_players: parsed.data.max_players,
    p_starts_at: null,
    p_is_public: true
  });
  if (error) return NextResponse.json({ error: "TOURNAMENT_CREATE_FAILED", message: error.message }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
