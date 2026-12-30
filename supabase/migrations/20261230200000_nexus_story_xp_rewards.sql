-- Harden the XP trigger's name resolution and reward authentic Story activity.
alter function public.nexus_award_message_xp() set search_path = '';

create or replace function public.nexus_award_story_xp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today_count integer;
  v_start timestamptz := ((now() at time zone 'Asia/Jakarta')::date::timestamp at time zone 'Asia/Jakarta');
  v_end timestamptz := (((now() at time zone 'Asia/Jakarta')::date + 1)::timestamp at time zone 'Asia/Jakarta');
begin
  if new.user_id is null then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 0));

  insert into public.nexus_user_wallets (user_id, coins, xp)
  values (new.user_id, 0, 0)
  on conflict (user_id) do nothing;

  perform 1 from public.nexus_user_wallets
  where user_id = new.user_id
  for update;

  select count(*)::integer into v_today_count
  from public.nexus_xp_transactions
  where user_id = new.user_id
    and reason = 'story_posted'
    and created_at >= v_start
    and created_at < v_end;

  -- Reward at most five Stories per Jakarta calendar day.
  if v_today_count < 5 then
    update public.nexus_user_wallets
    set xp = xp + 5, updated_at = now()
    where user_id = new.user_id;

    insert into public.nexus_xp_transactions (user_id, amount, reason, actor_id)
    values (new.user_id, 5, 'story_posted', new.user_id);
  end if;

  return new;
end;
$$;

drop trigger if exists nexus_story_award_xp on public.nexus_stories;
create trigger nexus_story_award_xp
after insert on public.nexus_stories
for each row execute function public.nexus_award_story_xp();

revoke all on function public.nexus_award_story_xp() from public, anon, authenticated;
