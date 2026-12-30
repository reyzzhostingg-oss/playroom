create table if not exists public.nexus_user_sanctions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('suspend', 'ban', 'unban', 'unsuspend')),
  reason text not null default '',
  expires_at timestamptz,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists nexus_user_sanctions_user_created_idx
  on public.nexus_user_sanctions (user_id, created_at desc);

alter table public.nexus_user_sanctions enable row level security;

drop policy if exists "staff read user sanctions" on public.nexus_user_sanctions;
create policy "staff read user sanctions"
  on public.nexus_user_sanctions for select to authenticated
  using (private.nexus_is_staff());

drop policy if exists "owner insert user sanctions" on public.nexus_user_sanctions;
create policy "owner insert user sanctions"
  on public.nexus_user_sanctions for insert to authenticated
  with check (
    exists (
      select 1 from public.nexus_user_roles r
      where r.user_id = (select auth.uid()) and r.role in ('owner', 'super_admin')
    )
  );

comment on table public.nexus_user_sanctions is
  'Append-only audit history for account suspensions and bans. Current enforcement is managed by Supabase Auth admin API.';
