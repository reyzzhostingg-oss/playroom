-- Keep game room membership changes behind trusted RPCs only.
-- The application creates rooms via nexus_create_game_room and joins via
-- nexus_join_game_room; direct client-side INSERT must never bypass room
-- capacity, join-code and game-specific rules.
drop policy if exists "players join own seat" on public.nexus_game_players;
drop policy if exists "users create own game rooms" on public.nexus_game_rooms;

revoke insert on table public.nexus_game_players from anon, authenticated;
revoke insert on table public.nexus_game_rooms from anon, authenticated;
