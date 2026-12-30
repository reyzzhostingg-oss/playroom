revoke all on function public.nexus_create_game_room(text, boolean, smallint) from public, anon;
grant execute on function public.nexus_create_game_room(text, boolean, smallint) to authenticated;

revoke all on function public.nexus_create_group(text) from public, anon;
grant execute on function public.nexus_create_group(text) to authenticated;

revoke all on function public.nexus_join_game_room(text) from public, anon;
grant execute on function public.nexus_join_game_room(text) to authenticated;

revoke all on function public.nexus_is_game_player(uuid) from public, anon;
grant execute on function public.nexus_is_game_player(uuid) to authenticated;

revoke all on function public.nexus_is_member(uuid) from public, anon;
grant execute on function public.nexus_is_member(uuid) to authenticated;
