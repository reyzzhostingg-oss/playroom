-- Mission XP rewards must immediately refresh XP-based achievement unlocks.
create or replace function public.nexus_claim_daily_mission(p_mission_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_start timestamptz;
  v_end timestamptz;
  v_mission public.nexus_daily_mission_definitions%rowtype;
  v_progress integer := 0;
  v_reward integer;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_mission
  from public.nexus_daily_mission_definitions d
  where d.mission_key = p_mission_key and d.active = true;
  if not found then raise exception 'MISSION_NOT_FOUND'; end if;

  v_start := v_today::timestamp at time zone 'Asia/Jakarta';
  v_end := (v_today + 1)::timestamp at time zone 'Asia/Jakarta';

  if v_mission.action_type = 'messages' then
    select count(*)::integer into v_progress
    from public.nexus_messages m
    where m.sender_id = v_user_id and m.created_at >= v_start and m.created_at < v_end
      and (nullif(btrim(m.body), '') is not null or m.media_url is not null);
  elsif v_mission.action_type = 'stories' then
    select count(*)::integer into v_progress
    from public.nexus_stories s
    where s.user_id = v_user_id and s.created_at >= v_start and s.created_at < v_end;
  end if;

  if v_progress < v_mission.goal then
    return jsonb_build_object('success', false, 'error', 'MISSION_NOT_COMPLETED', 'progress', v_progress, 'goal', v_mission.goal);
  end if;

  insert into public.nexus_daily_mission_claims(user_id, mission_date, mission_key, reward_xp)
  values (v_user_id, v_today, v_mission.mission_key, v_mission.reward_xp)
  on conflict (user_id, mission_date, mission_key) do nothing
  returning reward_xp into v_reward;

  if not found then return jsonb_build_object('success', false, 'error', 'ALREADY_CLAIMED'); end if;

  insert into public.nexus_user_wallets(user_id, xp, coins, updated_at)
  values (v_user_id, v_reward, 0, now())
  on conflict (user_id) do update
    set xp = public.nexus_user_wallets.xp + excluded.xp, updated_at = now();

  insert into public.nexus_xp_transactions(user_id, amount, reason, actor_id)
  values (v_user_id, v_reward, 'daily_mission:' || v_mission.mission_key, null);

  perform public.nexus_sync_achievements();

  return jsonb_build_object('success', true, 'mission_key', v_mission.mission_key, 'reward_xp', v_reward, 'mission_date', v_today);
end;
$$;

revoke all on function public.nexus_claim_daily_mission(text) from public, anon;
grant execute on function public.nexus_claim_daily_mission(text) to authenticated;
