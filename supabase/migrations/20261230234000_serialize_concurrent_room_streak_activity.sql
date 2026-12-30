create or replace function public.nexus_track_mutual_chat_streak()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_kind text;
  v_today date;
  v_yesterday date;
  v_participants integer := 0;
  v_streak public.nexus_streaks%rowtype;
  v_next_count integer;
begin
  if new.is_automated or new.sender_id is null then
    return new;
  end if;

  select c.kind into v_kind
  from public.nexus_conversations c
  where c.id = new.conversation_id;

  if v_kind is null or v_kind not in ('direct', 'group') then
    return new;
  end if;

  -- Serialize activity for this room so concurrent first messages see the
  -- committed participant row from the previous transaction.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.conversation_id::text, 0)
  );

  v_today := (clock_timestamp() at time zone 'Asia/Jakarta')::date;
  v_yesterday := v_today - 1;

  insert into public.nexus_streak_daily_participants(conversation_id, user_id, activity_date)
  values (new.conversation_id, new.sender_id, v_today)
  on conflict (conversation_id, user_id, activity_date) do nothing;

  select count(*)::integer into v_participants
  from public.nexus_streak_daily_participants d
  where d.conversation_id = new.conversation_id
    and d.activity_date = v_today;

  if v_participants < 2 then
    return new;
  end if;

  insert into public.nexus_streaks(conversation_id, current_count, best_count, last_activity_date, updated_at)
  values (new.conversation_id, 1, 1, v_today, clock_timestamp())
  on conflict (conversation_id) do nothing;

  select * into v_streak
  from public.nexus_streaks s
  where s.conversation_id = new.conversation_id
  for update;

  if not found then
    return new;
  end if;

  if v_streak.last_activity_date = v_today then
    insert into public.nexus_streak_history(streak_id, activity_date)
    values (v_streak.id, v_today)
    on conflict (streak_id, activity_date) do nothing;
    return new;
  elsif v_streak.last_activity_date = v_yesterday then
    v_next_count := v_streak.current_count + 1;
  else
    v_next_count := 1;
  end if;

  update public.nexus_streaks
  set current_count = v_next_count,
      best_count = greatest(best_count, v_next_count),
      last_activity_date = v_today,
      updated_at = clock_timestamp()
  where id = v_streak.id;

  insert into public.nexus_streak_history(streak_id, activity_date)
  values (v_streak.id, v_today)
  on conflict (streak_id, activity_date) do nothing;

  return new;
end;
$function$;
