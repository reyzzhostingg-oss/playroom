import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "INVALID_TOURNAMENT_ID" }, { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: tournament, error } = await supabase.from("nexus_tournaments")
    .select("id,name,game_key,description,max_players,is_public,status,starts_at,created_by,created_at")
    .eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: "TOURNAMENT_READ_FAILED", message: error.message }, { status: 500 });
  if (!tournament) return NextResponse.json({ error: "TOURNAMENT_NOT_FOUND" }, { status: 404 });

  const [{ data: registrations, error: regError }, { data: matches, error: matchError }] = await Promise.all([
    supabase.from("nexus_tournament_registrations").select("user_id,joined_at")
      .eq("tournament_id", id).order("joined_at", { ascending: true }),
    supabase.from("nexus_tournament_matches").select("id,round_number,match_number,player1_id,player2_id,winner_id,status,game_room_id")
      .eq("tournament_id", id).order("round_number", { ascending: true }).order("match_number", { ascending: true })
  ]);
  if (regError) return NextResponse.json({ error: "REGISTRATIONS_READ_FAILED", message: regError.message }, { status: 500 });
  if (matchError) return NextResponse.json({ error: "MATCHES_READ_FAILED", message: matchError.message }, { status: 500 });

  const userIds = [...new Set([
    ...(registrations ?? []).map(item => item.user_id),
    ...(matches ?? []).flatMap(item => [item.player1_id,item.player2_id,item.winner_id].filter(Boolean) as string[])
  ])];
  const { data: profiles } = userIds.length
    ? await supabase.from("nexus_profiles").select("id,username,display_name,avatar_url").in("id", userIds)
    : { data: [] };
  const profileMap = new Map((profiles ?? []).map(profile => [profile.id, profile]));

  return NextResponse.json({
    data: {
      tournament,
      current_user_id: user.id,
      registrations: (registrations ?? []).map(item => ({ ...item, profile: profileMap.get(item.user_id) ?? null })),
      matches: (matches ?? []).map(item => ({
        ...item,
        player1: item.player1_id ? profileMap.get(item.player1_id) ?? null : null,
        player2: item.player2_id ? profileMap.get(item.player2_id) ?? null : null,
        winner: item.winner_id ? profileMap.get(item.winner_id) ?? null : null
      }))
    }
  });
}
