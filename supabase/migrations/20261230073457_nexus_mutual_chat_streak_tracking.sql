create table if not exists public.nexus_streak_daily_participants (
  conversation_id uuid not null references public.nexus_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null,
  created_at timestamptz not null default now(),
  primary key (conversation_id, user_id, activity_date)
);
alter table public.nexus_streak_daily_participants enable row level security;
revoke all on public.nexus_streak_daily_participants from anon, authenticated;

create unique index if not exists nexus_streaks_conversation_unique
  on public.nexus_streaks(conversation_id);
create unique index if not exists nexus_streak_history_day_unique
  on public.nexus_streak_history(streak_id, activity_date);

create or replace function public.nexus_track_mutual_chat_streak()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_yesterday date := (now() at time zone 'Asia/Jakarta')::date - 1;
  v_participants integer := 0;
  v_streak public.nexus_streaks%rowtype;
  v_next_count integer;
begin
  if new.reply_to is not null or new.sender_id is null then return new; end if;

  select c.kind into v_kind from public.nexus_conversations c where c.id = new.conversation_id;
  if v_kind is distinct from 'direct' then return new; end if;

  insert into public.nexus_streak_daily_participants(conversation_id,user_id,activity_date)
  values (new.conversation_id,new.sender_id,v_today)
  on conflict (conversation_id,user_id,activity_date) do nothing;

  select count(*)::integer into v_participants
  from public.nexus_streak_daily_participants d
  where d.conversation_id = new.conversation_id and d.activity_date = v_today;
  if v_participants < 2 then return new; end if;

  select * into v_streak from public.nexus_streaks s
  where s.conversation_id = new.conversation_id for update;

  if not found then
    insert into public.nexus_streaks(conversation_id,current_count,best_count,last_activity_date,updated_at)
    values(new.conversation_id,1,1,v_today,now()) returning * into v_streak;
    insert into public.nexus_streak_history(streak_id,activity_date)
    values(v_streak.id,v_today) on conflict (streak_id,activity_date) do nothing;
    return new;
  end if;

  if v_streak.last_activity_date = v_today then return new;
  elsif v_streak.last_activity_date = v_yesterday then v_next_count := v_streak.current_count + 1;
  else v_next_count := 1;
  end if;

  update public.nexus_streaks
  set current_count=v_next_count,best_count=greatest(best_count,v_next_count),
      last_activity_date=v_today,updated_at=now()
  where id=v_streak.id;

  insert into public.nexus_streak_history(streak_id,activity_date)
  values(v_streak.id,v_today) on conflict (streak_id,activity_date) do nothing;
  return new;
end;
$$;

drop trigger if exists nexus_message_track_mutual_streak on public.nexus_messages;
create trigger nexus_message_track_mutual_streak
after insert on public.nexus_messages
for each row execute function public.nexus_track_mutual_chat_streak();

revoke all on function public.nexus_track_mutual_chat_streak() from public,anon,authenticated;
