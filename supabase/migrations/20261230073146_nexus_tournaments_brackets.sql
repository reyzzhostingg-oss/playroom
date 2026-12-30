create table if not exists public.nexus_tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 3 and 80),
  game_key text not null check (game_key in ('uno','chess','ludo','snakes_ladders')),
  description text not null default '' check (char_length(description) <= 500),
  max_players smallint not null default 8 check (max_players in (2,4,8,16,32,64)),
  is_public boolean not null default true,
  status text not null default 'open' check (status in ('open','in_progress','completed','cancelled')),
  starts_at timestamptz,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.nexus_tournament_registrations (
  tournament_id uuid not null references public.nexus_tournaments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (tournament_id,user_id)
);
create table if not exists public.nexus_tournament_matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.nexus_tournaments(id) on delete cascade,
  round_number smallint not null check (round_number > 0),
  match_number smallint not null check (match_number > 0),
  player1_id uuid references auth.users(id) on delete set null,
  player2_id uuid references auth.users(id) on delete set null,
  winner_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','completed','bye')),
  game_room_id uuid references public.nexus_game_rooms(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (tournament_id,round_number,match_number)
);
create index if not exists nexus_tournaments_status_start_idx on public.nexus_tournaments(status,starts_at,created_at desc);
create index if not exists nexus_tournaments_creator_idx on public.nexus_tournaments(created_by,created_at desc);
create index if not exists nexus_tournament_registrations_user_idx on public.nexus_tournament_registrations(user_id,joined_at desc);
create index if not exists nexus_tournament_matches_round_idx on public.nexus_tournament_matches(tournament_id,round_number,match_number);
alter table public.nexus_tournaments enable row level security;
alter table public.nexus_tournament_registrations enable row level security;
alter table public.nexus_tournament_matches enable row level security;
revoke all on public.nexus_tournaments from anon,authenticated;
revoke all on public.nexus_tournament_registrations from anon,authenticated;
revoke all on public.nexus_tournament_matches from anon,authenticated;
grant select on public.nexus_tournaments to authenticated;
grant select on public.nexus_tournament_registrations to authenticated;
grant select on public.nexus_tournament_matches to authenticated;
drop policy if exists "nexus public tournaments read" on public.nexus_tournaments;
create policy "nexus public tournaments read" on public.nexus_tournaments for select to authenticated using (is_public=true or created_by=(select auth.uid()));
drop policy if exists "nexus public tournament registrations read" on public.nexus_tournament_registrations;
create policy "nexus public tournament registrations read" on public.nexus_tournament_registrations for select to authenticated using (
  exists(select 1 from public.nexus_tournaments t where t.id=tournament_id and (t.is_public=true or t.created_by=(select auth.uid())))
);
drop policy if exists "nexus public tournament matches read" on public.nexus_tournament_matches;
create policy "nexus public tournament matches read" on public.nexus_tournament_matches for select to authenticated using (
  exists(select 1 from public.nexus_tournaments t where t.id=tournament_id and (t.is_public=true or t.created_by=(select auth.uid())))
);

-- Functions below are security-definer transactions; browser roles have read-only table grants.
create or replace function public.nexus_create_tournament(p_name text,p_game_key text,p_description text default '',p_max_players smallint default 8,p_starts_at timestamptz default null,p_is_public boolean default true)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_tournament public.nexus_tournaments%rowtype;
begin
  if v_user is null then raise exception 'UNAUTHORIZED'; end if;
  if char_length(btrim(coalesce(p_name,''))) not between 3 and 80 then raise exception 'INVALID_TOURNAMENT_NAME'; end if;
  if p_game_key not in ('uno','chess','ludo','snakes_ladders') then raise exception 'INVALID_GAME'; end if;
  if p_max_players not in (2,4,8,16,32,64) then raise exception 'INVALID_PLAYER_CAPACITY'; end if;
  if char_length(coalesce(p_description,''))>500 then raise exception 'DESCRIPTION_TOO_LONG'; end if;
  insert into public.nexus_tournaments(name,game_key,description,max_players,is_public,status,starts_at,created_by)
  values(btrim(p_name),p_game_key,btrim(coalesce(p_description,'')),p_max_players,coalesce(p_is_public,true),'open',p_starts_at,v_user)
  returning * into v_tournament;
  insert into public.nexus_tournament_registrations(tournament_id,user_id) values(v_tournament.id,v_user);
  return jsonb_build_object('id',v_tournament.id,'name',v_tournament.name,'game_key',v_tournament.game_key,'max_players',v_tournament.max_players,'status',v_tournament.status,'created_at',v_tournament.created_at);
end;
$$;

create or replace function public.nexus_join_tournament(p_tournament_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_tournament public.nexus_tournaments%rowtype; v_count integer;
begin
  if v_user is null then raise exception 'UNAUTHORIZED'; end if;
  select * into v_tournament from public.nexus_tournaments where id=p_tournament_id and is_public=true for update;
  if not found then raise exception 'TOURNAMENT_NOT_FOUND'; end if;
  if v_tournament.status<>'open' then raise exception 'REGISTRATION_CLOSED'; end if;
  if exists(select 1 from public.nexus_tournament_registrations r where r.tournament_id=p_tournament_id and r.user_id=v_user)
    then return jsonb_build_object('success',true,'already_joined',true); end if;
  select count(*)::integer into v_count from public.nexus_tournament_registrations r where r.tournament_id=p_tournament_id;
  if v_count>=v_tournament.max_players then raise exception 'TOURNAMENT_FULL'; end if;
  insert into public.nexus_tournament_registrations(tournament_id,user_id) values(p_tournament_id,v_user);
  return jsonb_build_object('success',true,'already_joined',false,'registered_count',v_count+1);
end;
$$;

create or replace function public.nexus_leave_tournament(p_tournament_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_tournament public.nexus_tournaments%rowtype; v_rows integer;
begin
  if v_user is null then raise exception 'UNAUTHORIZED'; end if;
  select * into v_tournament from public.nexus_tournaments where id=p_tournament_id for update;
  if not found then raise exception 'TOURNAMENT_NOT_FOUND'; end if;
  if v_tournament.status<>'open' then raise exception 'REGISTRATION_CLOSED'; end if;
  if v_tournament.created_by=v_user then raise exception 'HOST_CANNOT_LEAVE'; end if;
  delete from public.nexus_tournament_registrations where tournament_id=p_tournament_id and user_id=v_user;
  get diagnostics v_rows=row_count;
  return jsonb_build_object('success',v_rows=1,'left',v_rows=1);
end;
$$;

create or replace function public.nexus_start_tournament(p_tournament_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_tournament public.nexus_tournaments%rowtype; v_player record; v_players uuid[]:=array[]::uuid[]; v_count integer; v_target integer:=1; v_byes integer; v_match_number integer:=0; v_index integer; v_first integer; v_second integer;
begin
  if v_user is null then raise exception 'UNAUTHORIZED'; end if;
  select * into v_tournament from public.nexus_tournaments where id=p_tournament_id for update;
  if not found then raise exception 'TOURNAMENT_NOT_FOUND'; end if;
  if v_tournament.created_by<>v_user then raise exception 'ONLY_HOST_CAN_START'; end if;
  if v_tournament.status<>'open' then raise exception 'TOURNAMENT_NOT_OPEN'; end if;
  for v_player in select r.user_id from public.nexus_tournament_registrations r where r.tournament_id=p_tournament_id order by r.joined_at,r.user_id
  loop v_players:=array_append(v_players,v_player.user_id); end loop;
  v_count:=coalesce(array_length(v_players,1),0);
  if v_count<2 then raise exception 'TOURNAMENT_NEEDS_TWO_PLAYERS'; end if;
  if v_count>v_tournament.max_players then raise exception 'TOURNAMENT_OVER_CAPACITY'; end if;
  while v_target<v_count loop v_target:=v_target*2; end loop;
  v_byes:=v_target-v_count;
  for v_index in 1..v_byes loop
    v_match_number:=v_match_number+1;
    insert into public.nexus_tournament_matches(tournament_id,round_number,match_number,player1_id,winner_id,status)
    values(p_tournament_id,1,v_match_number,v_players[v_index],v_players[v_index],'bye');
  end loop;
  v_index:=v_byes+1;
  while v_index<=v_count loop
    v_match_number:=v_match_number+1; v_first:=v_index; v_second:=v_index+1;
    insert into public.nexus_tournament_matches(tournament_id,round_number,match_number,player1_id,player2_id,status)
    values(p_tournament_id,1,v_match_number,v_players[v_first],v_players[v_second],'pending');
    v_index:=v_index+2;
  end loop;
  update public.nexus_tournaments set status='in_progress',updated_at=now() where id=p_tournament_id;
  return jsonb_build_object('success',true,'participants',v_count,'first_round_matches',v_match_number,'byes',v_byes);
end;
$$;

create or replace function public.nexus_tournament_record_result(p_match_id uuid,p_winner_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_match public.nexus_tournament_matches%rowtype; v_tournament public.nexus_tournaments%rowtype; v_open_count integer; v_winner_count integer; v_round smallint; v_next_round smallint; v_match_number integer:=0; v_player record; v_first uuid; v_second uuid; v_index integer:=0;
begin
  if v_user is null then raise exception 'UNAUTHORIZED'; end if;
  select * into v_match from public.nexus_tournament_matches where id=p_match_id for update;
  if not found then raise exception 'MATCH_NOT_FOUND'; end if;
  select * into v_tournament from public.nexus_tournaments where id=v_match.tournament_id for update;
  if not found then raise exception 'TOURNAMENT_NOT_FOUND'; end if;
  if v_tournament.created_by<>v_user then raise exception 'ONLY_HOST_CAN_RECORD_RESULT'; end if;
  if v_tournament.status<>'in_progress' then raise exception 'TOURNAMENT_NOT_ACTIVE'; end if;
  if v_match.status<>'pending' then raise exception 'MATCH_ALREADY_RECORDED'; end if;
  if p_winner_id not in (v_match.player1_id,v_match.player2_id) then raise exception 'WINNER_NOT_IN_MATCH'; end if;
  update public.nexus_tournament_matches set winner_id=p_winner_id,status='completed' where id=p_match_id;
  v_round:=v_match.round_number;
  select count(*)::integer into v_open_count from public.nexus_tournament_matches m where m.tournament_id=v_match.tournament_id and m.round_number=v_round and m.status='pending';
  if v_open_count>0 then return jsonb_build_object('success',true,'round_completed',false,'tournament_completed',false); end if;
  select count(*)::integer into v_winner_count from public.nexus_tournament_matches m where m.tournament_id=v_match.tournament_id and m.round_number=v_round and m.winner_id is not null;
  if v_winner_count=1 then
    update public.nexus_tournaments set status='completed',updated_at=now() where id=v_match.tournament_id;
    return jsonb_build_object('success',true,'round_completed',true,'tournament_completed',true);
  end if;
  v_next_round:=v_round+1;
  for v_player in select m.winner_id from public.nexus_tournament_matches m where m.tournament_id=v_match.tournament_id and m.round_number=v_round and m.winner_id is not null order by m.match_number
  loop
    v_index:=v_index+1;
    if v_index%2=1 then v_first:=v_player.winner_id;
    else
      v_second:=v_player.winner_id; v_match_number:=v_match_number+1;
      insert into public.nexus_tournament_matches(tournament_id,round_number,match_number,player1_id,player2_id,status)
      values(v_match.tournament_id,v_next_round,v_match_number,v_first,v_second,'pending');
    end if;
  end loop;
  return jsonb_build_object('success',true,'round_completed',true,'tournament_completed',false,'next_round',v_next_round);
end;
$$;

revoke all on function public.nexus_create_tournament(text,text,text,smallint,timestamptz,boolean) from public,anon;
revoke all on function public.nexus_join_tournament(uuid) from public,anon;
revoke all on function public.nexus_leave_tournament(uuid) from public,anon;
revoke all on function public.nexus_start_tournament(uuid) from public,anon;
revoke all on function public.nexus_tournament_record_result(uuid,uuid) from public,anon;
grant execute on function public.nexus_create_tournament(text,text,text,smallint,timestamptz,boolean) to authenticated;
grant execute on function public.nexus_join_tournament(uuid) to authenticated;
grant execute on function public.nexus_leave_tournament(uuid) to authenticated;
grant execute on function public.nexus_start_tournament(uuid) to authenticated;
grant execute on function public.nexus_tournament_record_result(uuid,uuid) to authenticated;
