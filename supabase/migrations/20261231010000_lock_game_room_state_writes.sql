-- Prevent authenticated clients from bypassing the authoritative game engines.
-- Chess/Ludo/Snakes & Ladders write through the Edge Function service role;
-- UNO writes through the SECURITY DEFINER game RPCs.
drop policy if exists "game participants can update room state" on public.nexus_game_rooms;
drop policy if exists "room creator updates game room" on public.nexus_game_rooms;

comment on table public.nexus_game_rooms is
  'Game state is written only by trusted game RPCs and the nexus-game-action Edge Function; direct client UPDATE is intentionally denied.';
