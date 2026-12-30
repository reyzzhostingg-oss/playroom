create or replace function public.nexus_join_game_room(p_join_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_room public.nexus_game_rooms%rowtype;
  v_seat smallint;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED' using errcode = '28000'; end if;
  select * into v_room from public.nexus_game_rooms
  where join_code = upper(trim(p_join_code)) and status = 'waiting'
  for update;
  if not found then raise exception 'ROOM_NOT_FOUND_OR_CLOSED' using errcode = 'P0002'; end if;
  if exists (select 1 from public.nexus_game_players where room_id=v_room.id and user_id=v_user) then
    return jsonb_build_object('room_id',v_room.id,'seat',(select seat from public.nexus_game_players where room_id=v_room.id and user_id=v_user),'already_joined',true);
  end if;
  select min(seats.seat_value)::smallint into v_seat
  from generate_series(0, v_room.max_players - 1) as seats(seat_value)
  where not exists (select 1 from public.nexus_game_players gp where gp.room_id=v_room.id and gp.seat=seats.seat_value);
  if v_seat is null then raise exception 'ROOM_FULL' using errcode = 'P0001'; end if;
  insert into public.nexus_game_players(room_id,user_id,seat) values(v_room.id,v_user,v_seat);
  return jsonb_build_object('room_id',v_room.id,'seat',v_seat,'already_joined',false);
end;
$$;
revoke all on function public.nexus_join_game_room(text) from public;
grant execute on function public.nexus_join_game_room(text) to authenticated;
