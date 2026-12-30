revoke insert, update, delete on public.nexus_game_rooms from anon, authenticated;
revoke insert, update, delete on public.nexus_game_players from anon, authenticated;
grant select on public.nexus_game_rooms to authenticated;
grant select on public.nexus_game_players to authenticated;