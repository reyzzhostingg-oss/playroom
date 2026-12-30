create or replace function private.admin_economy_overview(p_limit integer default 50)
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
    where r.user_id = v_uid and r.role in ('owner','super_admin','admin')
  ) then
    raise exception 'ADMIN_REQUIRED' using errcode = '42501';
  end if;

  select pg_catalog.jsonb_build_object(
    'wallets', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'user_id', w.user_id, 'username', p.username, 'display_name', p.display_name,
        'coins', w.coins, 'xp', w.xp, 'updated_at', w.updated_at
      ) order by w.xp desc, w.coins desc)
      from (
        select * from public.nexus_user_wallets order by xp desc, coins desc
        limit least(greatest(coalesce(p_limit,50),1),100)
      ) w
      left join public.nexus_profiles p on p.id = w.user_id
    ), '[]'::jsonb),
    'total_wallets', (select pg_catalog.count(*) from public.nexus_user_wallets),
    'total_coins', coalesce((select pg_catalog.sum(coins) from public.nexus_user_wallets),0),
    'total_xp', coalesce((select pg_catalog.sum(xp) from public.nexus_user_wallets),0),
    'recent_xp_transactions', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', tx.id, 'user_id', tx.user_id, 'username', p.username,
        'amount', tx.amount, 'reason', tx.reason, 'actor_id', tx.actor_id, 'created_at', tx.created_at
      ) order by tx.created_at desc)
      from (
        select * from public.nexus_xp_transactions order by created_at desc limit 100
      ) tx
      left join public.nexus_profiles p on p.id = tx.user_id
    ), '[]'::jsonb),
    'achievements', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'achievement_key', achievement_key, 'title', title, 'description', description,
        'icon', icon, 'requirement_type', requirement_type, 'requirement_value', requirement_value,
        'reward_xp', reward_xp, 'sort_order', sort_order
      ) order by sort_order)
      from public.nexus_achievement_catalog
    ), '[]'::jsonb),
    'missions', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'mission_key', mission_key, 'title', title, 'description', description,
        'action_type', action_type, 'goal', goal, 'reward_xp', reward_xp, 'active', active, 'sort_order', sort_order
      ) order by sort_order)
      from public.nexus_daily_mission_definitions
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function private.admin_economy_overview(integer) from public, anon;
grant execute on function private.admin_economy_overview(integer) to authenticated;

create or replace function public.admin_economy_overview(p_limit integer default 50)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.admin_economy_overview(p_limit);
$$;
revoke all on function public.admin_economy_overview(integer) from public, anon;
grant execute on function public.admin_economy_overview(integer) to authenticated;