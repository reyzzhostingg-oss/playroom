alter table public.nexus_game_rooms add column if not exists is_public boolean not null default false;
create index if not exists nexus_game_rooms_public_waiting_idx on public.nexus_game_rooms (game_key, created_at desc) where is_public = true and status = 'waiting';
create or replace function public.nexus_is_game_player(p_room_id uuid) returns boolean language sql stable security definer set search_path=public,pg_temp as $$ select exists(select 1 from public.nexus_game_players gp where gp.room_id=p_room_id and gp.user_id=auth.uid()); $$;
revoke all on function public.nexus_is_game_player(uuid) from public;
grant execute on function public.nexus_is_game_player(uuid) to authenticated;
drop policy if exists nexus_game_rooms_public_waiting_read on public.nexus_game_rooms;
create policy nexus_game_rooms_public_waiting_read on public.nexus_game_rooms for select to authenticated using (is_public=true and status='waiting');
drop policy if exists nexus_game_rooms_participant_read on public.nexus_game_rooms;
create policy nexus_game_rooms_participant_read on public.nexus_game_rooms for select to authenticated using (public.nexus_is_game_player(id));
drop policy if exists nexus_game_players_room_participant_read on public.nexus_game_players;
create policy nexus_game_players_room_participant_read on public.nexus_game_players for select to authenticated using (public.nexus_is_game_player(room_id));
create or replace function public.nexus_join_game_room(p_join_code text) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.nexus_game_rooms%rowtype; v_seat smallint;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED' using errcode='28000'; end if;
 select * into v_room from public.nexus_game_rooms where join_code=upper(trim(p_join_code)) and status='waiting' for update;
 if not found then raise exception 'ROOM_NOT_FOUND_OR_CLOSED' using errcode='P0002'; end if;
 if exists(select 1 from public.nexus_game_players where room_id=v_room.id and user_id=v_user) then
  return jsonb_build_object('room_id',v_room.id,'seat',(select seat from public.nexus_game_players where room_id=v_room.id and user_id=v_user),'already_joined',true);
 end if;
 select min(seat_value)::smallint into v_seat from generate_series(0,v_room.max_players-1) as seat_value
 where not exists(select 1 from public.nexus_game_players gp where gp.room_id=v_room.id and gp.seat=seat_value);
 if v_seat is null then raise exception 'ROOM_FULL' using errcode='P0001'; end if;
 insert into public.nexus_game_players(room_id,user_id,seat) values(v_room.id,v_user,v_seat);
 return jsonb_build_object('room_id',v_room.id,'seat',v_seat,'already_joined',false);
end; $$;
revoke all on function public.nexus_join_game_room(text) from public;
grant execute on function public.nexus_join_game_room(text) to authenticated;
