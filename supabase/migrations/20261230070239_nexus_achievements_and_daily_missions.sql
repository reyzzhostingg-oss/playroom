create table if not exists public.nexus_achievement_catalog (
  achievement_key text primary key,
  title text not null,
  description text not null,
  icon text not null,
  requirement_type text not null check (requirement_type in ('messages','stories','xp')),
  requirement_value integer not null check (requirement_value > 0),
  reward_xp integer not null default 0 check (reward_xp >= 0),
  sort_order integer not null default 0
);

create table if not exists public.nexus_user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_key text not null references public.nexus_achievement_catalog(achievement_key) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_key)
);

create table if not exists public.nexus_daily_mission_definitions (
  mission_key text primary key,
  title text not null,
  description text not null,
  action_type text not null check (action_type in ('messages','stories')),
  goal integer not null check (goal > 0),
  reward_xp integer not null check (reward_xp > 0),
  sort_order integer not null default 0,
  active boolean not null default true
);

create table if not exists public.nexus_daily_mission_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_date date not null,
  mission_key text not null references public.nexus_daily_mission_definitions(mission_key) on delete restrict,
  reward_xp integer not null check (reward_xp > 0),
  claimed_at timestamptz not null default now(),
  primary key (user_id, mission_date, mission_key)
);

insert into public.nexus_achievement_catalog
  (achievement_key,title,description,icon,requirement_type,requirement_value,reward_xp,sort_order)
values
  ('first_message','Pesan Pertama','Kirim pesan pertamamu di NEXUS CHAT.','💬','messages',1,10,10),
  ('chat_10','Mulai Akrab','Kirim 10 pesan yang valid.','⚡','messages',10,20,20),
  ('chat_100','Sahabat Chat','Kirim 100 pesan yang valid.','🏅','messages',100,50,30),
  ('first_story','Pembuka Cerita','Bagikan Story pertamamu.','📸','stories',1,10,40),
  ('story_5','Story Creator','Bagikan 5 Story.','🌟','stories',5,30,50),
  ('xp_500','Rising Star','Kumpulkan total 500 XP.','🚀','xp',500,50,60)
on conflict (achievement_key) do update set
  title=excluded.title, description=excluded.description, icon=excluded.icon,
  requirement_type=excluded.requirement_type, requirement_value=excluded.requirement_value,
  reward_xp=excluded.reward_xp, sort_order=excluded.sort_order;

insert into public.nexus_daily_mission_definitions
  (mission_key,title,description,action_type,goal,reward_xp,sort_order)
values
  ('send_5_messages','Pemanasan Chat','Kirim 5 pesan hari ini.', 'messages',5,20,10),
  ('send_15_messages','Obrolan Aktif','Kirim 15 pesan hari ini.', 'messages',15,45,20),
  ('post_1_story','Berbagi Cerita','Bagikan 1 Story hari ini.', 'stories',1,25,30)
on conflict (mission_key) do update set
  title=excluded.title, description=excluded.description, action_type=excluded.action_type,
  goal=excluded.goal, reward_xp=excluded.reward_xp, sort_order=excluded.sort_order, active=true;

alter table public.nexus_achievement_catalog enable row level security;
alter table public.nexus_user_achievements enable row level security;
alter table public.nexus_daily_mission_definitions enable row level security;
alter table public.nexus_daily_mission_claims enable row level security;

revoke all on public.nexus_achievement_catalog from anon, authenticated;
revoke all on public.nexus_daily_mission_definitions from anon, authenticated;
revoke all on public.nexus_user_achievements from anon, authenticated;
revoke all on public.nexus_daily_mission_claims from anon, authenticated;

grant select on public.nexus_user_achievements to authenticated;
grant select on public.nexus_daily_mission_claims to authenticated;

drop policy if exists "nexus user achievements read own" on public.nexus_user_achievements;
create policy "nexus user achievements read own"
on public.nexus_user_achievements for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "nexus mission claims read own" on public.nexus_daily_mission_claims;
create policy "nexus mission claims read own"
on public.nexus_daily_mission_claims for select to authenticated
using ((select auth.uid()) = user_id);

create or replace function public.nexus_sync_achievements()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_messages integer := 0;
  v_stories integer := 0;
  v_xp bigint := 0;
  v_new record;
  v_reward integer;
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select count(*)::integer into v_messages
  from public.nexus_messages m
  where m.sender_id = v_user_id
    and (nullif(btrim(m.body), '') is not null or m.media_url is not null);

  select count(*)::integer into v_stories
  from public.nexus_stories s where s.user_id = v_user_id;

  select coalesce(w.xp, 0) into v_xp
  from public.nexus_user_wallets w where w.user_id = v_user_id;
  v_xp := coalesce(v_xp, 0);

  for v_new in
    insert into public.nexus_user_achievements(user_id, achievement_key)
    select v_user_id, a.achievement_key
    from public.nexus_achievement_catalog a
    where
      (a.requirement_type = 'messages' and v_messages >= a.requirement_value)
      or (a.requirement_type = 'stories' and v_stories >= a.requirement_value)
      or (a.requirement_type = 'xp' and v_xp >= a.requirement_value)
    on conflict (user_id, achievement_key) do nothing
    returning achievement_key
  loop
    select a.reward_xp into v_reward
    from public.nexus_achievement_catalog a
    where a.achievement_key = v_new.achievement_key;

    if coalesce(v_reward, 0) > 0 then
      insert into public.nexus_user_wallets(user_id, xp, coins, updated_at)
      values (v_user_id, v_reward, 0, now())
      on conflict (user_id) do update
        set xp = public.nexus_user_wallets.xp + excluded.xp, updated_at = now();

      insert into public.nexus_xp_transactions(user_id, amount, reason, actor_id)
      values (v_user_id, v_reward, 'achievement:' || v_new.achievement_key, null);
    end if;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
    'achievement_key', a.achievement_key,
    'title', a.title,
    'description', a.description,
    'icon', a.icon,
    'requirement_type', a.requirement_type,
    'requirement_value', a.requirement_value,
    'reward_xp', a.reward_xp,
    'unlocked_at', ua.unlocked_at
  ) order by a.sort_order), '[]'::jsonb)
  into v_result
  from public.nexus_achievement_catalog a
  left join public.nexus_user_achievements ua
    on ua.achievement_key = a.achievement_key and ua.user_id = v_user_id;

  return v_result;
end;
$$;

create or replace function public.nexus_daily_mission_status()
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
  v_messages integer := 0;
  v_stories integer := 0;
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  v_start := v_today::timestamp at time zone 'Asia/Jakarta';
  v_end := (v_today + 1)::timestamp at time zone 'Asia/Jakarta';

  select count(*)::integer into v_messages
  from public.nexus_messages m
  where m.sender_id = v_user_id and m.created_at >= v_start and m.created_at < v_end
    and (nullif(btrim(m.body), '') is not null or m.media_url is not null);

  select count(*)::integer into v_stories
  from public.nexus_stories s
  where s.user_id = v_user_id and s.created_at >= v_start and s.created_at < v_end;

  select coalesce(jsonb_agg(jsonb_build_object(
    'mission_key', d.mission_key,
    'title', d.title,
    'description', d.description,
    'goal', d.goal,
    'reward_xp', d.reward_xp,
    'progress', least(case when d.action_type = 'messages' then v_messages else v_stories end, d.goal),
    'completed', case when d.action_type = 'messages' then v_messages else v_stories end >= d.goal,
    'claimed', c.mission_key is not null,
    'mission_date', v_today
  ) order by d.sort_order), '[]'::jsonb)
  into v_result
  from public.nexus_daily_mission_definitions d
  left join public.nexus_daily_mission_claims c
    on c.user_id = v_user_id and c.mission_date = v_today and c.mission_key = d.mission_key
  where d.active = true;

  return v_result;
end;
$$;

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

  return jsonb_build_object('success', true, 'mission_key', v_mission.mission_key, 'reward_xp', v_reward, 'mission_date', v_today);
end;
$$;

create or replace function public.nexus_auto_sync_achievements()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.nexus_sync_achievements();
  return new;
end;
$$;

drop trigger if exists nexus_message_sync_achievements on public.nexus_messages;
create trigger nexus_message_sync_achievements
after insert on public.nexus_messages
for each row execute function public.nexus_auto_sync_achievements();

drop trigger if exists nexus_story_sync_achievements on public.nexus_stories;
create trigger nexus_story_sync_achievements
after insert on public.nexus_stories
for each row execute function public.nexus_auto_sync_achievements();

revoke all on function public.nexus_sync_achievements() from public, anon;
revoke all on function public.nexus_daily_mission_status() from public, anon;
revoke all on function public.nexus_claim_daily_mission(text) from public, anon;
revoke all on function public.nexus_auto_sync_achievements() from public, anon, authenticated;
grant execute on function public.nexus_sync_achievements() to authenticated;
grant execute on function public.nexus_daily_mission_status() to authenticated;
grant execute on function public.nexus_claim_daily_mission(text) to authenticated;
