alter table public.nexus_messages
  add column if not exists is_automated boolean not null default false;

create or replace function public.nexus_award_message_xp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_today_count integer;
begin
  if new.is_automated or new.sender_id is null
     or (coalesce(new.body, '') = '' and new.media_url is null) then
    return new;
  end if;
  insert into public.nexus_user_wallets(user_id,coins,xp)
  values(new.sender_id,0,0) on conflict(user_id) do nothing;
  perform 1 from public.nexus_user_wallets where user_id=new.sender_id for update;
  select count(*)::integer into v_today_count
  from public.nexus_xp_transactions
  where user_id=new.sender_id and reason='message_sent'
    and created_at >= date_trunc('day',now());
  if v_today_count < 50 then
    update public.nexus_user_wallets set xp=xp+2,updated_at=now()
    where user_id=new.sender_id;
    insert into public.nexus_xp_transactions(user_id,amount,reason,actor_id)
    values(new.sender_id,2,'message_sent',new.sender_id);
  end if;
  return new;
end;
$$;

create or replace function public.nexus_process_auto_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_kind text; v_target record; v_allowed uuid;
begin
  if new.is_automated or new.sender_id is null then return new; end if;
  select c.kind into v_kind from public.nexus_conversations c where c.id=new.conversation_id;
  if v_kind is distinct from 'direct' then return new; end if;
  for v_target in
    select m.user_id,ar.message
    from public.nexus_members m
    join public.nexus_auto_replies ar on ar.user_id=m.user_id
    where m.conversation_id=new.conversation_id and m.user_id<>new.sender_id and ar.enabled=true
  loop
    v_allowed:=null;
    insert into public.nexus_auto_reply_log(user_id,conversation_id,last_replied_at)
    values(v_target.user_id,new.conversation_id,now())
    on conflict(user_id,conversation_id) do update
      set last_replied_at=excluded.last_replied_at
      where public.nexus_auto_reply_log.last_replied_at < now()-interval '12 hours'
    returning user_id into v_allowed;
    if v_allowed is not null then
      insert into public.nexus_messages(conversation_id,sender_id,body,reply_to,is_automated)
      values(new.conversation_id,v_target.user_id,v_target.message,new.id,true);
    end if;
  end loop;
  return new;
end;
$$;

create or replace function public.nexus_sync_achievements()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_user_id uuid:=auth.uid(); v_messages integer:=0; v_stories integer:=0;
  v_xp bigint:=0; v_new record; v_reward integer; v_result jsonb;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  select count(*)::integer into v_messages from public.nexus_messages m
  where m.sender_id=v_user_id and m.is_automated=false
    and (nullif(btrim(m.body),'') is not null or m.media_url is not null);
  select count(*)::integer into v_stories from public.nexus_stories s where s.user_id=v_user_id;
  select coalesce(w.xp,0) into v_xp from public.nexus_user_wallets w where w.user_id=v_user_id;
  v_xp:=coalesce(v_xp,0);
  for v_new in
    insert into public.nexus_user_achievements(user_id,achievement_key)
    select v_user_id,a.achievement_key from public.nexus_achievement_catalog a
    where (a.requirement_type='messages' and v_messages>=a.requirement_value)
       or (a.requirement_type='stories' and v_stories>=a.requirement_value)
       or (a.requirement_type='xp' and v_xp>=a.requirement_value)
    on conflict(user_id,achievement_key) do nothing returning achievement_key
  loop
    select a.reward_xp into v_reward from public.nexus_achievement_catalog a
    where a.achievement_key=v_new.achievement_key;
    if coalesce(v_reward,0)>0 then
      insert into public.nexus_user_wallets(user_id,xp,coins,updated_at)
      values(v_user_id,v_reward,0,now())
      on conflict(user_id) do update
        set xp=public.nexus_user_wallets.xp+excluded.xp,updated_at=now();
      insert into public.nexus_xp_transactions(user_id,amount,reason,actor_id)
      values(v_user_id,v_reward,'achievement:'||v_new.achievement_key,null);
    end if;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object(
    'achievement_key',a.achievement_key,'title',a.title,'description',a.description,
    'icon',a.icon,'requirement_type',a.requirement_type,
    'requirement_value',a.requirement_value,'reward_xp',a.reward_xp,'unlocked_at',ua.unlocked_at
  ) order by a.sort_order),'[]'::jsonb)
  into v_result
  from public.nexus_achievement_catalog a
  left join public.nexus_user_achievements ua
    on ua.achievement_key=a.achievement_key and ua.user_id=v_user_id;
  return v_result;
end;
$$;

create or replace function public.nexus_daily_mission_status()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_user_id uuid:=auth.uid(); v_today date:=(now() at time zone 'Asia/Jakarta')::date;
  v_start timestamptz; v_end timestamptz; v_messages integer:=0;
  v_stories integer:=0; v_result jsonb;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  v_start:=v_today::timestamp at time zone 'Asia/Jakarta';
  v_end:=(v_today+1)::timestamp at time zone 'Asia/Jakarta';
  select count(*)::integer into v_messages from public.nexus_messages m
  where m.sender_id=v_user_id and m.is_automated=false
    and m.created_at>=v_start and m.created_at<v_end
    and (nullif(btrim(m.body),'') is not null or m.media_url is not null);
  select count(*)::integer into v_stories from public.nexus_stories s
  where s.user_id=v_user_id and s.created_at>=v_start and s.created_at<v_end;
  select coalesce(jsonb_agg(jsonb_build_object(
    'mission_key',d.mission_key,'title',d.title,'description',d.description,
    'goal',d.goal,'reward_xp',d.reward_xp,
    'progress',least(case when d.action_type='messages' then v_messages else v_stories end,d.goal),
    'completed',case when d.action_type='messages' then v_messages else v_stories end>=d.goal,
    'claimed',c.mission_key is not null,'mission_date',v_today
  ) order by d.sort_order),'[]'::jsonb)
  into v_result
  from public.nexus_daily_mission_definitions d
  left join public.nexus_daily_mission_claims c
    on c.user_id=v_user_id and c.mission_date=v_today and c.mission_key=d.mission_key
  where d.active=true;
  return v_result;
end;
$$;

create or replace function public.nexus_claim_daily_mission(p_mission_key text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_user_id uuid:=auth.uid(); v_today date:=(now() at time zone 'Asia/Jakarta')::date;
  v_start timestamptz; v_end timestamptz; v_mission public.nexus_daily_mission_definitions%rowtype;
  v_progress integer:=0; v_reward integer;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  select * into v_mission from public.nexus_daily_mission_definitions d
  where d.mission_key=p_mission_key and d.active=true;
  if not found then raise exception 'MISSION_NOT_FOUND'; end if;
  v_start:=v_today::timestamp at time zone 'Asia/Jakarta';
  v_end:=(v_today+1)::timestamp at time zone 'Asia/Jakarta';
  if v_mission.action_type='messages' then
    select count(*)::integer into v_progress from public.nexus_messages m
    where m.sender_id=v_user_id and m.is_automated=false
      and m.created_at>=v_start and m.created_at<v_end
      and (nullif(btrim(m.body),'') is not null or m.media_url is not null);
  elsif v_mission.action_type='stories' then
    select count(*)::integer into v_progress from public.nexus_stories s
    where s.user_id=v_user_id and s.created_at>=v_start and s.created_at<v_end;
  end if;
  if v_progress<v_mission.goal then
    return jsonb_build_object('success',false,'error','MISSION_NOT_COMPLETED','progress',v_progress,'goal',v_mission.goal);
  end if;
  insert into public.nexus_daily_mission_claims(user_id,mission_date,mission_key,reward_xp)
  values(v_user_id,v_today,v_mission.mission_key,v_mission.reward_xp)
  on conflict(user_id,mission_date,mission_key) do nothing returning reward_xp into v_reward;
  if not found then return jsonb_build_object('success',false,'error','ALREADY_CLAIMED'); end if;
  insert into public.nexus_user_wallets(user_id,xp,coins,updated_at)
  values(v_user_id,v_reward,0,now())
  on conflict(user_id) do update
    set xp=public.nexus_user_wallets.xp+excluded.xp,updated_at=now();
  insert into public.nexus_xp_transactions(user_id,amount,reason,actor_id)
  values(v_user_id,v_reward,'daily_mission:'||v_mission.mission_key,null);
  return jsonb_build_object('success',true,'mission_key',v_mission.mission_key,'reward_xp',v_reward,'mission_date',v_today);
end;
$$;

create or replace function public.nexus_track_mutual_chat_streak()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
  v_kind text; v_today date:=(now() at time zone 'Asia/Jakarta')::date;
  v_yesterday date:=(now() at time zone 'Asia/Jakarta')::date-1;
  v_participants integer:=0; v_streak public.nexus_streaks%rowtype; v_next_count integer;
begin
  if new.is_automated or new.sender_id is null then return new; end if;
  select c.kind into v_kind from public.nexus_conversations c where c.id=new.conversation_id;
  if v_kind is distinct from 'direct' then return new; end if;
  insert into public.nexus_streak_daily_participants(conversation_id,user_id,activity_date)
  values(new.conversation_id,new.sender_id,v_today)
  on conflict(conversation_id,user_id,activity_date) do nothing;
  select count(*)::integer into v_participants from public.nexus_streak_daily_participants d
  where d.conversation_id=new.conversation_id and d.activity_date=v_today;
  if v_participants<2 then return new; end if;
  select * into v_streak from public.nexus_streaks s
  where s.conversation_id=new.conversation_id for update;
  if not found then
    insert into public.nexus_streaks(conversation_id,current_count,best_count,last_activity_date,updated_at)
    values(new.conversation_id,1,1,v_today,now()) returning * into v_streak;
    insert into public.nexus_streak_history(streak_id,activity_date)
    values(v_streak.id,v_today) on conflict(streak_id,activity_date) do nothing;
    return new;
  end if;
  if v_streak.last_activity_date=v_today then return new;
  elsif v_streak.last_activity_date=v_yesterday then v_next_count:=v_streak.current_count+1;
  else v_next_count:=1; end if;
  update public.nexus_streaks
  set current_count=v_next_count,best_count=greatest(best_count,v_next_count),
      last_activity_date=v_today,updated_at=now()
  where id=v_streak.id;
  insert into public.nexus_streak_history(streak_id,activity_date)
  values(v_streak.id,v_today) on conflict(streak_id,activity_date) do nothing;
  return new;
end;
$$;
