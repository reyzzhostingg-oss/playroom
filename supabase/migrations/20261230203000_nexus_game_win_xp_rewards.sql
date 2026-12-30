-- Award a modest, idempotent XP reward when a multiplayer room is completed.
create or replace function public.nexus_award_game_win_xp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_winner_id uuid;
begin
  if old.status is not distinct from new.status or new.status <> 'finished' then
    return new;
  end if;

  begin
    v_winner_id := nullif(new.state ->> 'winner', '')::uuid;
  exception when invalid_text_representation then
    return new;
  end;

  if v_winner_id is null then
    return new;
  end if;

  if not exists (
    select 1 from public.nexus_game_players gp
    where gp.room_id = new.id and gp.user_id = v_winner_id
  ) then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_winner_id::text, 0));

  if exists (
    select 1 from public.nexus_xp_transactions x
    where x.user_id = v_winner_id
      and x.reason = 'game_win:' || new.id::text
  ) then
    return new;
  end if;

  insert into public.nexus_user_wallets (user_id, coins, xp)
  values (v_winner_id, 0, 0)
  on conflict (user_id) do nothing;

  update public.nexus_user_wallets
  set xp = xp + 30, updated_at = now()
  where user_id = v_winner_id;

  insert into public.nexus_xp_transactions (user_id, amount, reason, actor_id)
  values (v_winner_id, 30, 'game_win:' || new.id::text, null);

  return new;
end;
$$;

drop trigger if exists nexus_game_room_award_winner_xp on public.nexus_game_rooms;
create trigger nexus_game_room_award_winner_xp
after update of status on public.nexus_game_rooms
for each row
when (old.status is distinct from new.status and new.status = 'finished')
execute function public.nexus_award_game_win_xp();

revoke all on function public.nexus_award_game_win_xp() from public, anon, authenticated;
