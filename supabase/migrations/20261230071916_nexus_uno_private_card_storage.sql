create table if not exists public.nexus_uno_private_hands (
  room_id uuid not null,
  user_id uuid not null,
  hand jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (room_id,user_id),
  foreign key (room_id,user_id) references public.nexus_game_players(room_id,user_id) on delete cascade
);

create table if not exists public.nexus_uno_private_decks (
  room_id uuid primary key references public.nexus_game_rooms(id) on delete cascade,
  draw_pile jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.nexus_uno_private_hands enable row level security;
alter table public.nexus_uno_private_decks enable row level security;

revoke all on public.nexus_uno_private_hands from anon,authenticated;
revoke all on public.nexus_uno_private_decks from anon,authenticated;
grant select on public.nexus_uno_private_hands to authenticated;

drop policy if exists "nexus uno player reads own hand" on public.nexus_uno_private_hands;
create policy "nexus uno player reads own hand"
on public.nexus_uno_private_hands for select to authenticated
using (
  user_id = (select auth.uid())
  and public.nexus_is_game_player(room_id)
);