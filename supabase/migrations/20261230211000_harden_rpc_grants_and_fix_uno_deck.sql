-- Tighten RPC exposure and fix the duplicate card left in UNO's draw pile.
do $$
declare
  v_definition text;
  v_old text := $old$    if v_card is null then raise exception 'DECK_SETUP_FAILED'; end if;

    v_discard := jsonb_build_array(v_card);$old$;
  v_new text := $new$    if v_card is null then raise exception 'DECK_SETUP_FAILED'; end if;

    update public.nexus_uno_private_decks
    set draw_pile = v_draw, updated_at = now()
    where room_id = p_room_id;

    v_discard := jsonb_build_array(v_card);$new$;
begin
  v_definition := pg_catalog.pg_get_functiondef('public.nexus_uno_action(uuid,text,text,text)'::regprocedure);
  if position(v_old in v_definition) = 0 then
    raise exception 'UNO_PATCH_TARGET_NOT_FOUND';
  end if;
  execute replace(v_definition, v_old, v_new);
end;
$$;

revoke all on function public.nexus_add_group_member(uuid,uuid) from public, anon;
grant execute on function public.nexus_add_group_member(uuid,uuid) to authenticated;
revoke all on function public.nexus_claim_daily_mission(text) from public, anon;
grant execute on function public.nexus_claim_daily_mission(text) to authenticated;
revoke all on function public.nexus_create_community(text,text,text) from public, anon;
grant execute on function public.nexus_create_community(text,text,text) to authenticated;
revoke all on function public.nexus_create_direct_conversation(uuid) from public, anon;
grant execute on function public.nexus_create_direct_conversation(uuid) to authenticated;
revoke all on function public.nexus_create_game_room(text,boolean,smallint) from public, anon;
grant execute on function public.nexus_create_game_room(text,boolean,smallint) to authenticated;
revoke all on function public.nexus_create_group(text) from public, anon;
grant execute on function public.nexus_create_group(text) to authenticated;
revoke all on function public.nexus_create_public_channel(text,text) from public, anon;
grant execute on function public.nexus_create_public_channel(text,text) to authenticated;
revoke all on function public.nexus_create_tournament(text,text,text,smallint,timestamptz,boolean) from public, anon;
grant execute on function public.nexus_create_tournament(text,text,text,smallint,timestamptz,boolean) to authenticated;
revoke all on function public.nexus_daily_mission_status() from public, anon;
grant execute on function public.nexus_daily_mission_status() to authenticated;
revoke all on function public.nexus_is_game_player(uuid) from public, anon;
grant execute on function public.nexus_is_game_player(uuid) to authenticated;
revoke all on function public.nexus_is_member(uuid) from public, anon;
grant execute on function public.nexus_is_member(uuid) to authenticated;
revoke all on function public.nexus_join_community(uuid) from public, anon;
grant execute on function public.nexus_join_community(uuid) to authenticated;
revoke all on function public.nexus_join_game_room(text) from public, anon;
grant execute on function public.nexus_join_game_room(text) to authenticated;
revoke all on function public.nexus_join_tournament(uuid) from public, anon;
grant execute on function public.nexus_join_tournament(uuid) to authenticated;
revoke all on function public.nexus_leaderboard(integer) from public, anon;
grant execute on function public.nexus_leaderboard(integer) to authenticated;
revoke all on function public.nexus_leave_community(uuid) from public, anon;
grant execute on function public.nexus_leave_community(uuid) to authenticated;
revoke all on function public.nexus_leave_tournament(uuid) from public, anon;
grant execute on function public.nexus_leave_tournament(uuid) to authenticated;
revoke all on function public.nexus_start_tournament(uuid) from public, anon;
grant execute on function public.nexus_start_tournament(uuid) to authenticated;
revoke all on function public.nexus_sync_achievements() from public, anon;
grant execute on function public.nexus_sync_achievements() to authenticated;
revoke all on function public.nexus_tournament_record_result(uuid,uuid) from public, anon;
grant execute on function public.nexus_tournament_record_result(uuid,uuid) to authenticated;
revoke all on function public.nexus_uno_action(uuid,text,text,text) from public, anon;
grant execute on function public.nexus_uno_action(uuid,text,text,text) to authenticated;

comment on table public.nexus_auto_reply_log is 'Internal automation log; direct client access intentionally denied by RLS.';
comment on table public.nexus_streak_daily_participants is 'Internal streak aggregation table; direct client access intentionally denied by RLS.';
comment on table public.nexus_uno_private_decks is 'Private UNO draw piles; access only through authenticated game RPCs.';
