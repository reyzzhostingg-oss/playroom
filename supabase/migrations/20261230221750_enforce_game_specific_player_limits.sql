-- Enforce game-specific lobby limits at the trusted RPC boundary.
-- Chess is strictly two-player; the other supported games allow 2-4 players.
create or replace function public.nexus_create_game_room(
  p_game_key text,
  p_is_public boolean,
  p_max_players smallint
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_room public.nexus_game_rooms%rowtype;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED' using errcode='28000';
  end if;

  if p_game_key not in ('uno','chess','ludo','snakes_ladders') then
    raise exception 'INVALID_GAME' using errcode='22023';
  end if;

  if p_max_players not between 2 and 4 then
    raise exception 'INVALID_PLAYER_COUNT' using errcode='22023';
  end if;

  if p_game_key = 'chess' and p_max_players <> 2 then
    raise exception 'CHESS_REQUIRES_TWO_PLAYERS' using errcode='22023';
  end if;

  if p_is_public is null then
    raise exception 'ROOM_VISIBILITY_REQUIRED' using errcode='22023';
  end if;

  insert into public.nexus_game_rooms(game_key,created_by,max_players,is_public,status,state)
  values(p_game_key,v_user,p_max_players,p_is_public,'waiting',jsonb_build_object('phase','lobby','history','[]'::jsonb))
  returning * into v_room;

  insert into public.nexus_game_players(room_id,user_id,seat)
  values(v_room.id,v_user,0);

  return jsonb_build_object('room',to_jsonb(v_room),'seat',0);
end;
$function$;

revoke all on function public.nexus_create_game_room(text,boolean,smallint) from public, anon;
grant execute on function public.nexus_create_game_room(text,boolean,smallint) to authenticated;
