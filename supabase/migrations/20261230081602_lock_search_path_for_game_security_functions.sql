create or replace function public.nexus_create_game_room(
  p_game_key text,
  p_is_public boolean,
  p_max_players smallint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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

  insert into public.nexus_game_rooms(game_key,created_by,max_players,is_public,status,state)
  values(p_game_key,v_user,p_max_players,p_is_public,'waiting',jsonb_build_object('phase','lobby','history','[]'::jsonb))
  returning * into v_room;

  insert into public.nexus_game_players(room_id,user_id,seat)
  values(v_room.id,v_user,0);

  return jsonb_build_object('room',to_jsonb(v_room),'seat',0);
end;
$$;

create or replace function public.nexus_join_game_room(p_join_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_room public.nexus_game_rooms%rowtype;
  v_seat smallint;
  v_count integer;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED' using errcode='28000';
  end if;

  select * into v_room
  from public.nexus_game_rooms
  where join_code=upper(trim(p_join_code))
    and status='waiting'
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND_OR_CLOSED' using errcode='P0002';
  end if;

  if exists(select 1 from public.nexus_game_players where room_id=v_room.id and user_id=v_user) then
    return jsonb_build_object(
      'room_id',v_room.id,
      'seat',(select seat from public.nexus_game_players where room_id=v_room.id and user_id=v_user),
      'already_joined',true
    );
  end if;

  select min(seats.seat_value)::smallint into v_seat
  from generate_series(0,v_room.max_players-1) as seats(seat_value)
  where not exists(
    select 1 from public.nexus_game_players gp
    where gp.room_id=v_room.id and gp.seat=seats.seat_value
  );

  if v_seat is null then
    raise exception 'ROOM_FULL' using errcode='P0001';
  end if;

  insert into public.nexus_game_players(room_id,user_id,seat)
  values(v_room.id,v_user,v_seat);

  select count(*) into v_count from public.nexus_game_players where room_id=v_room.id;
  if v_count>=v_room.max_players then
    update public.nexus_game_rooms
    set status='playing',
        state=jsonb_set(coalesce(state,'{}'::jsonb),'{phase}','"playing"'::jsonb,true),
        revision=revision+1,
        updated_at=now()
    where id=v_room.id;
  end if;

  return jsonb_build_object('room_id',v_room.id,'seat',v_seat,'already_joined',false);
end;
$$;

create or replace function public.nexus_is_game_player(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.nexus_game_players gp
    where gp.room_id=p_room_id and gp.user_id=(select auth.uid())
  );
$$;

create or replace function public.nexus_is_member(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.nexus_members m
    where m.conversation_id=cid and m.user_id=(select auth.uid())
  );
$$;
