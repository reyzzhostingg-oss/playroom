create or replace function private.admin_game_overview(
  p_status text default null,
  p_game_key text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.nexus_user_roles r
    where r.user_id = v_uid and r.role in ('owner','super_admin','admin','moderator')
  ) then
    raise exception 'STAFF_REQUIRED' using errcode = '42501';
  end if;

  select pg_catalog.jsonb_build_object(
    'rooms', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', room.id,
        'game_key', room.game_key,
        'status', room.status,
        'created_by', room.created_by,
        'creator_username', profile.username,
        'creator_display_name', profile.display_name,
        'created_at', room.created_at,
        'updated_at', room.updated_at,
        'max_players', room.max_players,
        'is_public', room.is_public,
        'revision', room.revision,
        'player_count', (select pg_catalog.count(*) from public.nexus_game_players gp where gp.room_id = room.id)
      ) order by room.created_at desc)
      from (
        select * from public.nexus_game_rooms
        where (p_status is null or status = p_status)
          and (p_game_key is null or game_key = p_game_key)
        order by created_at desc
        limit least(greatest(coalesce(p_limit,50),1),100)
        offset greatest(coalesce(p_offset,0),0)
      ) room
      left join public.nexus_profiles profile on profile.id = room.created_by
    ), '[]'::jsonb),
    'total_rooms', (
      select pg_catalog.count(*) from public.nexus_game_rooms
      where (p_status is null or status = p_status)
        and (p_game_key is null or game_key = p_game_key)
    ),
    'tournaments', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', t.id,
        'name', t.name,
        'game_key', t.game_key,
        'status', t.status,
        'max_players', t.max_players,
        'is_public', t.is_public,
        'starts_at', t.starts_at,
        'created_at', t.created_at,
        'registration_count', (select pg_catalog.count(*) from public.nexus_tournament_registrations tr where tr.tournament_id = t.id),
        'match_count', (select pg_catalog.count(*) from public.nexus_tournament_matches tm where tm.tournament_id = t.id)
      ) order by t.created_at desc)
      from (select * from public.nexus_tournaments order by created_at desc limit 50) t
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function private.admin_game_overview(text,text,integer,integer) from public, anon;
grant execute on function private.admin_game_overview(text,text,integer,integer) to authenticated;

create or replace function public.admin_game_overview(
  p_status text default null,
  p_game_key text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.admin_game_overview(p_status,p_game_key,p_limit,p_offset);
$$;

revoke all on function public.admin_game_overview(text,text,integer,integer) from public, anon;
grant execute on function public.admin_game_overview(text,text,integer,integer) to authenticated;