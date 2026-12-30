create or replace function public.nexus_leaderboard(p_limit integer default 100)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'rank', ranked.rank,
      'user_id', ranked.user_id,
      'username', ranked.username,
      'display_name', ranked.display_name,
      'avatar_url', ranked.avatar_url,
      'xp', ranked.xp,
      'level', 1 + floor(ranked.xp / 100.0)::integer
    ) order by ranked.rank
  ), '[]'::jsonb)
  into v_result
  from (
    select
      row_number() over (order by coalesce(w.xp, 0) desc, p.created_at asc, p.id asc)::integer as rank,
      p.id as user_id,
      p.username,
      p.display_name,
      p.avatar_url,
      coalesce(w.xp, 0)::bigint as xp
    from public.nexus_profiles p
    left join public.nexus_user_wallets w on w.user_id = p.id
    where p.username is not null
    order by coalesce(w.xp, 0) desc, p.created_at asc, p.id asc
    limit greatest(1, least(coalesce(p_limit, 100), 100))
  ) ranked;

  return jsonb_build_object(
    'entries', v_result,
    'current_user_id', v_user_id
  );
end;
$$;

revoke all on function public.nexus_leaderboard(integer) from public, anon;
grant execute on function public.nexus_leaderboard(integer) to authenticated;
