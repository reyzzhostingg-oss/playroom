create or replace function public.nexus_award_message_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today_count integer;
begin
  if new.sender_id is null or (coalesce(new.body, '') = '' and new.media_url is null) then
    return new;
  end if;

  insert into public.nexus_user_wallets (user_id, coins, xp)
  values (new.sender_id, 0, 0)
  on conflict (user_id) do nothing;

  perform 1 from public.nexus_user_wallets
  where user_id = new.sender_id
  for update;

  select count(*)::integer into v_today_count
  from public.nexus_xp_transactions
  where user_id = new.sender_id
    and reason = 'message_sent'
    and created_at >= date_trunc('day', now());

  if v_today_count < 50 then
    update public.nexus_user_wallets
    set xp = xp + 2, updated_at = now()
    where user_id = new.sender_id;

    insert into public.nexus_xp_transactions (user_id, amount, reason, actor_id)
    values (new.sender_id, 2, 'message_sent', new.sender_id);
  end if;

  return new;
end;
$$;

drop trigger if exists nexus_message_award_xp on public.nexus_messages;
create trigger nexus_message_award_xp
after insert on public.nexus_messages
for each row execute function public.nexus_award_message_xp();

revoke all on function public.nexus_award_message_xp() from public, anon, authenticated;
