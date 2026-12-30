create table if not exists public.nexus_uno_private_hands (
  room_id uuid not null,
  user_id uuid not null,
  hand jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (room_id,user_id),
  foreign key (room_id,user_id) references public.nexus_game_players(room_id,user_id) on delete cascade
);

create table if not exists public.nexus_uno_private_decks (
  room_id uuid primary key references public.nexus_game_rooms(id) on delete cascade,
  draw_pile jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.nexus_uno_private_hands enable row level security;
alter table public.nexus_uno_private_decks enable row level security;
revoke all on public.nexus_uno_private_hands from anon,authenticated;
revoke all on public.nexus_uno_private_decks from anon,authenticated;
grant select on public.nexus_uno_private_hands to authenticated;
drop policy if exists "nexus uno player reads own hand" on public.nexus_uno_private_hands;
create policy "nexus uno player reads own hand"
on public.nexus_uno_private_hands for select to authenticated
using (user_id=(select auth.uid()) and public.nexus_is_game_player(room_id));

CREATE OR REPLACE FUNCTION public.nexus_uno_action(p_room_id uuid, p_action text, p_card_id text DEFAULT NULL::text, p_color text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_room public.nexus_game_rooms%rowtype;
  v_state jsonb;
  v_deck jsonb := '[]'::jsonb;
  v_draw jsonb := '[]'::jsonb;
  v_discard jsonb := '[]'::jsonb;
  v_hands jsonb := '{}'::jsonb;
  v_hand jsonb := '[]'::jsonb;
  v_new_hand jsonb := '[]'::jsonb;
  v_players jsonb := '[]'::jsonb;
  v_player_row record;
  v_player uuid;
  v_card jsonb;
  v_top jsonb;
  v_pending uuid;
  v_winner uuid;
  v_color text;
  v_value text;
  v_copy integer;
  v_i integer;
  v_j integer;
  v_count integer;
  v_turn integer;
  v_next integer;
  v_target_index integer;
  v_direction integer;
  v_steps integer;
  v_penalty integer;
  v_current uuid;
  v_current_color text;
  v_has_drawn boolean;
  v_playable boolean;
  v_uno_called boolean;
  v_new_color text;
  v_hand_counts jsonb := '{}'::jsonb;
begin
  if v_user is null then raise exception 'UNAUTHORIZED' using errcode='28000'; end if;
  if p_action not in ('start','play','draw','pass','call_uno','catch_uno') then
    raise exception 'INVALID_ACTION' using errcode='22023';
  end if;

  select * into v_room
  from public.nexus_game_rooms
  where id = p_room_id
  for update;

  if not found then raise exception 'ROOM_NOT_FOUND' using errcode='P0002'; end if;
  if v_room.game_key <> 'uno' then raise exception 'NOT_AN_UNO_ROOM' using errcode='22023'; end if;
  if not exists (
    select 1 from public.nexus_game_players gp
    where gp.room_id = p_room_id and gp.user_id = v_user
  ) then raise exception 'NOT_A_ROOM_PLAYER' using errcode='42501'; end if;

  v_state := coalesce(v_room.state, '{}'::jsonb);

  if p_action = 'start' then
    if v_room.created_by <> v_user then raise exception 'ONLY_HOST_CAN_START' using errcode='42501'; end if;
    if v_room.status not in ('waiting','playing') then raise exception 'ROOM_CLOSED' using errcode='P0001'; end if;
    if exists (
      select 1 from public.nexus_uno_private_hands
      where room_id=p_room_id
    ) then raise exception 'GAME_ALREADY_STARTED' using errcode='P0001'; end if;

    select count(*)::integer into v_count
    from public.nexus_game_players gp where gp.room_id = p_room_id;
    if v_count < 2 or v_count > 4 then raise exception 'UNO_NEEDS_2_TO_4_PLAYERS' using errcode='22023'; end if;

    for v_color in select unnest(array['red','yellow','green','blue']) loop
      v_deck := v_deck || jsonb_build_array(jsonb_build_object(
        'id', gen_random_uuid()::text, 'color', v_color, 'value', '0'
      ));
      for v_i in 1..9 loop
        for v_copy in 1..2 loop
          v_deck := v_deck || jsonb_build_array(jsonb_build_object(
            'id', gen_random_uuid()::text, 'color', v_color, 'value', v_i::text
          ));
        end loop;
      end loop;
      foreach v_value in array array['skip','reverse','draw2'] loop
        for v_copy in 1..2 loop
          v_deck := v_deck || jsonb_build_array(jsonb_build_object(
            'id', gen_random_uuid()::text, 'color', v_color, 'value', v_value
          ));
        end loop;
      end loop;
    end loop;

    for v_i in 1..4 loop
      v_deck := v_deck || jsonb_build_array(jsonb_build_object(
        'id', gen_random_uuid()::text, 'color', 'wild', 'value', 'wild'
      ));
      v_deck := v_deck || jsonb_build_array(jsonb_build_object(
        'id', gen_random_uuid()::text, 'color', 'wild', 'value', 'wild_draw4'
      ));
    end loop;

    select coalesce(jsonb_agg(item.card order by random()), '[]'::jsonb)
    into v_draw
    from jsonb_array_elements(v_deck) as item(card);

    for v_player_row in
      select gp.user_id from public.nexus_game_players gp
      where gp.room_id = p_room_id order by gp.seat
    loop
      v_player := v_player_row.user_id;
      v_hand := '[]'::jsonb;
      for v_i in 1..7 loop
        v_card := v_draw -> 0;
        v_draw := v_draw - 0;
        v_hand := v_hand || jsonb_build_array(v_card);
      end loop;
      v_players := v_players || jsonb_build_array(v_player::text);
      v_hands := jsonb_set(v_hands, array[v_player::text], v_hand, true);
    end loop;

    for v_player_row in
      select gp.user_id from public.nexus_game_players gp where gp.room_id = p_room_id
    loop
      insert into public.nexus_uno_private_hands(room_id,user_id,hand,updated_at)
      values (p_room_id,v_player_row.user_id,v_hands -> v_player_row.user_id::text,now())
      on conflict (room_id,user_id) do update set hand=excluded.hand,updated_at=now();
    end loop;
    insert into public.nexus_uno_private_decks(room_id,draw_pile,updated_at)
    values (p_room_id,v_draw,now()) on conflict (room_id) do update
      set draw_pile=excluded.draw_pile,updated_at=now();
    select coalesce(jsonb_object_agg(key,to_jsonb(jsonb_array_length(value))),'{}'::jsonb)
    into v_hand_counts from jsonb_each(v_hands);

    v_card := null;
    v_i := 0;
    while v_i < jsonb_array_length(v_draw) loop
      v_top := v_draw -> v_i;
      if (v_top ->> 'value') ~ '^[0-9]+$' then
        v_card := v_top;
        v_draw := v_draw - v_i;
        exit;
      end if;
      v_i := v_i + 1;
    end loop;
    if v_card is null then raise exception 'DECK_SETUP_FAILED'; end if;

    v_discard := jsonb_build_array(v_card);
    v_state := jsonb_build_object(
      'phase','playing',
      'players',v_players,
      'hand_counts',v_hand_counts,
      'discard_pile',v_discard,
      'current_color',v_card ->> 'color',
      'turn_index',0,
      'direction',1,
      'uno_pending',null,
      'uno_called',false,
      'has_drawn',false,
      'drawn_card_id',null,
      'winner',null,
      'last_action',jsonb_build_object('type','start','by',v_user::text)
    );

    update public.nexus_game_rooms
    set status='playing', state=v_state, revision=revision+1, updated_at=now()
    where id=p_room_id
    returning * into v_room;

    return jsonb_build_object('state',v_state,'revision',v_room.revision);
  end if;

  if v_room.status <> 'playing' or v_state ->> 'phase' <> 'playing' then
    raise exception 'GAME_NOT_ACTIVE' using errcode='P0001';
  end if;

  v_players := v_state -> 'players';
  select coalesce(jsonb_object_agg(user_id::text,hand),'{}'::jsonb)
  into v_hands from public.nexus_uno_private_hands where room_id=p_room_id;
  select coalesce(draw_pile,'[]'::jsonb)
  into v_draw from public.nexus_uno_private_decks where room_id=p_room_id;
  v_discard := v_state -> 'discard_pile';
  v_count := jsonb_array_length(v_players);
  v_turn := (v_state ->> 'turn_index')::integer;
  v_direction := coalesce((v_state ->> 'direction')::integer,1);
  v_current := (v_players ->> v_turn)::uuid;
  v_hand := coalesce(v_hands -> v_user::text,'[]'::jsonb);
  v_pending := nullif(v_state ->> 'uno_pending','')::uuid;
  v_uno_called := coalesce((v_state ->> 'uno_called')::boolean,false);
  v_has_drawn := coalesce((v_state ->> 'has_drawn')::boolean,false);
  v_current_color := v_state ->> 'current_color';

  if p_action = 'call_uno' then
    if v_pending is distinct from v_user or v_uno_called then
      raise exception 'UNO_CALL_NOT_AVAILABLE' using errcode='P0001';
    end if;
    v_state := jsonb_set(v_state,'{uno_called}','true'::jsonb,true);
    update public.nexus_game_rooms set state=v_state,revision=revision+1,updated_at=now()
    where id=p_room_id returning * into v_room;
    return jsonb_build_object('state',v_state,'revision',v_room.revision);
  end if;

  if p_action = 'catch_uno' then
    if v_pending is null or v_uno_called or v_current <> v_user then
      raise exception 'UNO_CATCH_NOT_AVAILABLE' using errcode='P0001';
    end if;
    v_hand := coalesce(v_hands -> v_pending::text,'[]'::jsonb);
    for v_i in 1..2 loop
      if jsonb_array_length(v_draw)=0 and jsonb_array_length(v_discard)>1 then
        v_top := v_discard -> (jsonb_array_length(v_discard)-1);
        select coalesce(jsonb_agg(item.card order by random()),'[]'::jsonb)
        into v_draw
        from jsonb_array_elements(v_discard - (jsonb_array_length(v_discard)-1)) as item(card);
        v_discard := jsonb_build_array(v_top);
      end if;
      if jsonb_array_length(v_draw)=0 then exit; end if;
      v_card := v_draw -> 0;
      v_draw := v_draw - 0;
      v_hand := v_hand || jsonb_build_array(v_card);
    end loop;
    v_hands := jsonb_set(v_hands,array[v_pending::text],v_hand,true);
    update public.nexus_uno_private_hands set hand=v_hand,updated_at=now()
    where room_id=p_room_id and user_id=v_pending;
    update public.nexus_uno_private_decks set draw_pile=v_draw,updated_at=now() where room_id=p_room_id;
    select coalesce(jsonb_object_agg(key,to_jsonb(jsonb_array_length(value))),'{}'::jsonb)
    into v_hand_counts from jsonb_each(v_hands);
    v_state := v_state || jsonb_build_object(
      'hand_counts',v_hand_counts,'discard_pile',v_discard,
      'uno_pending',null,'uno_called',false,
      'last_action',jsonb_build_object('type','catch_uno','by',v_user::text,'target',v_pending::text,'penalty',2)
    );
    update public.nexus_game_rooms set state=v_state,revision=revision+1,updated_at=now()
    where id=p_room_id returning * into v_room;
    return jsonb_build_object('state',v_state,'revision',v_room.revision);
  end if;

  if v_pending is not null then
    if not v_uno_called and v_current = v_user then
      raise exception 'CATCH_UNO_FIRST' using errcode='P0001';
    elsif v_uno_called then
      v_state := jsonb_set(v_state,'{uno_pending}','null'::jsonb,true);
      v_state := jsonb_set(v_state,'{uno_called}','false'::jsonb,true);
      v_pending := null;
    end if;
  end if;

  if v_current <> v_user then raise exception 'NOT_YOUR_TURN' using errcode='42501'; end if;

  if p_action = 'draw' then
    if v_has_drawn then raise exception 'ALREADY_DREW_THIS_TURN' using errcode='P0001'; end if;
    v_top := v_discard -> (jsonb_array_length(v_discard)-1);
    select exists (
      select 1 from jsonb_array_elements(v_hand) as item(card)
      where item.card ->> 'color' = 'wild'
         or item.card ->> 'color' = v_current_color
         or item.card ->> 'value' = v_top ->> 'value'
    ) into v_playable;
    if v_playable then raise exception 'PLAYABLE_CARD_EXISTS' using errcode='P0001'; end if;

    if jsonb_array_length(v_draw)=0 and jsonb_array_length(v_discard)>1 then
      select coalesce(jsonb_agg(item.card order by random()),'[]'::jsonb)
      into v_draw
      from jsonb_array_elements(v_discard - (jsonb_array_length(v_discard)-1)) as item(card);
      v_discard := jsonb_build_array(v_top);
    end if;
    if jsonb_array_length(v_draw)=0 then raise exception 'NO_CARDS_LEFT'; end if;
    v_card := v_draw -> 0;
    v_draw := v_draw - 0;
    v_hand := v_hand || jsonb_build_array(v_card);
    v_hands := jsonb_set(v_hands,array[v_user::text],v_hand,true);
    update public.nexus_uno_private_hands set hand=v_hand,updated_at=now()
    where room_id=p_room_id and user_id=v_user;
    update public.nexus_uno_private_decks set draw_pile=v_draw,updated_at=now() where room_id=p_room_id;
    select coalesce(jsonb_object_agg(key,to_jsonb(jsonb_array_length(value))),'{}'::jsonb)
    into v_hand_counts from jsonb_each(v_hands);
    v_state := v_state || jsonb_build_object(
      'hand_counts',v_hand_counts,'discard_pile',v_discard,
      'has_drawn',true,'drawn_card_id',v_card ->> 'id',
      'last_action',jsonb_build_object('type','draw','by',v_user::text)
    );
    update public.nexus_game_rooms set state=v_state,revision=revision+1,updated_at=now()
    where id=p_room_id returning * into v_room;
    return jsonb_build_object('state',v_state,'revision',v_room.revision);
  end if;

  if p_action = 'pass' then
    if not v_has_drawn then raise exception 'DRAW_BEFORE_PASS' using errcode='P0001'; end if;
    v_next := ((v_turn + v_direction) % v_count + v_count) % v_count;
    v_state := v_state || jsonb_build_object(
      'turn_index',v_next,'has_drawn',false,'drawn_card_id',null,
      'last_action',jsonb_build_object('type','pass','by',v_user::text)
    );
    update public.nexus_game_rooms set state=v_state,revision=revision+1,updated_at=now()
    where id=p_room_id returning * into v_room;
    return jsonb_build_object('state',v_state,'revision',v_room.revision);
  end if;

  if p_action = 'play' then
    if p_card_id is null then raise exception 'CARD_ID_REQUIRED' using errcode='22023'; end if;
    select item.card into v_card
    from jsonb_array_elements(v_hand) as item(card)
    where item.card ->> 'id' = p_card_id;
    if v_card is null then raise exception 'CARD_NOT_IN_HAND' using errcode='42501'; end if;
    if v_has_drawn and (v_state ->> 'drawn_card_id') is distinct from p_card_id then
      raise exception 'ONLY_DRAWN_CARD_CAN_BE_PLAYED' using errcode='P0001';
    end if;

    v_top := v_discard -> (jsonb_array_length(v_discard)-1);
    if v_card ->> 'color' = 'wild' then
      if p_color is null or p_color not in ('red','yellow','green','blue') then
        raise exception 'CHOOSE_A_VALID_COLOR' using errcode='22023';
      end if;
      if v_card ->> 'value' = 'wild_draw4' and exists (
        select 1 from jsonb_array_elements(v_hand) as item(card)
        where item.card ->> 'id' <> p_card_id and item.card ->> 'color' = v_current_color
      ) then
        raise exception 'WILD_DRAW4_NOT_ALLOWED' using errcode='P0001';
      end if;
      v_new_color := p_color;
    else
      if v_card ->> 'color' <> v_current_color and v_card ->> 'value' <> v_top ->> 'value' then
        raise exception 'CARD_NOT_PLAYABLE' using errcode='P0001';
      end if;
      v_new_color := v_card ->> 'color';
    end if;

    select coalesce(jsonb_agg(item.card order by item.ordinality),'[]'::jsonb)
    into v_new_hand
    from jsonb_array_elements(v_hand) with ordinality as item(card,ordinality)
    where item.card ->> 'id' <> p_card_id;

    v_hands := jsonb_set(v_hands,array[v_user::text],v_new_hand,true);
    v_discard := v_discard || jsonb_build_array(v_card);

    if jsonb_array_length(v_new_hand)=0 then
      update public.nexus_uno_private_hands set hand=v_new_hand,updated_at=now()
      where room_id=p_room_id and user_id=v_user;
      update public.nexus_uno_private_decks set draw_pile=v_draw,updated_at=now() where room_id=p_room_id;
      select coalesce(jsonb_object_agg(key,to_jsonb(jsonb_array_length(value))),'{}'::jsonb)
      into v_hand_counts from jsonb_each(v_hands);
      v_state := v_state || jsonb_build_object(
        'phase','finished','hand_counts',v_hand_counts,'discard_pile',v_discard,
        'current_color',v_new_color,'winner',v_user::text,
        'uno_pending',null,'uno_called',false,'has_drawn',false,'drawn_card_id',null,
        'last_action',jsonb_build_object('type','win','by',v_user::text,'card',v_card)
      );
      update public.nexus_game_rooms set status='finished',state=v_state,revision=revision+1,updated_at=now()
      where id=p_room_id returning * into v_room;
      return jsonb_build_object('state',v_state,'revision',v_room.revision);
    end if;

    if jsonb_array_length(v_new_hand)=1 then
      v_pending := v_user;
      v_uno_called := false;
    end if;

    v_penalty := 0;
    v_steps := 1;
    v_target_index := ((v_turn + v_direction) % v_count + v_count) % v_count;

    case v_card ->> 'value'
      when 'skip' then v_steps := 2;
      when 'reverse' then
        v_direction := -v_direction;
        if v_count=2 then v_steps := 2; end if;
      when 'draw2' then
        v_penalty := 2; v_steps := 2;
      when 'wild_draw4' then
        v_penalty := 4; v_steps := 2;
      else null;
    end case;

    if v_penalty > 0 then
      v_player := (v_players ->> v_target_index)::uuid;
      v_hand := coalesce(v_hands -> v_player::text,'[]'::jsonb);
      for v_i in 1..v_penalty loop
        if jsonb_array_length(v_draw)=0 and jsonb_array_length(v_discard)>1 then
          v_top := v_discard -> (jsonb_array_length(v_discard)-1);
          select coalesce(jsonb_agg(item.card order by random()),'[]'::jsonb)
          into v_draw
          from jsonb_array_elements(v_discard - (jsonb_array_length(v_discard)-1)) as item(card);
          v_discard := jsonb_build_array(v_top);
        end if;
        if jsonb_array_length(v_draw)=0 then exit; end if;
        v_top := v_draw -> 0;
        v_draw := v_draw - 0;
        v_hand := v_hand || jsonb_build_array(v_top);
      end loop;
      v_hands := jsonb_set(v_hands,array[v_player::text],v_hand,true);
    end if;

    for v_player_row in
      select gp.user_id from public.nexus_game_players gp where gp.room_id = p_room_id
    loop
      update public.nexus_uno_private_hands
      set hand=coalesce(v_hands -> v_player_row.user_id::text,'[]'::jsonb),updated_at=now()
      where room_id=p_room_id and user_id=v_player_row.user_id;
    end loop;
    update public.nexus_uno_private_decks set draw_pile=v_draw,updated_at=now() where room_id=p_room_id;
    select coalesce(jsonb_object_agg(key,to_jsonb(jsonb_array_length(value))),'{}'::jsonb)
    into v_hand_counts from jsonb_each(v_hands);
    v_next := ((v_turn + (v_direction * v_steps)) % v_count + v_count) % v_count;
    v_state := v_state || jsonb_build_object(
      'hand_counts',v_hand_counts,'discard_pile',v_discard,
      'current_color',v_new_color,'turn_index',v_next,'direction',v_direction,
      'uno_pending',v_pending,'uno_called',v_uno_called,
      'has_drawn',false,'drawn_card_id',null,
      'last_action',jsonb_build_object('type','play','by',v_user::text,'card',v_card,'penalty',v_penalty)
    );
    update public.nexus_game_rooms set state=v_state,revision=revision+1,updated_at=now()
    where id=p_room_id returning * into v_room;
    return jsonb_build_object('state',v_state,'revision',v_room.revision);
  end if;

  raise exception 'INVALID_ACTION' using errcode='22023';
end;
$function$
;

revoke all on function public.nexus_uno_action(uuid,text,text,text) from public,anon;
grant execute on function public.nexus_uno_action(uuid,text,text,text) to authenticated;