create table if not exists public.nexus_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  expiration_time timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists nexus_push_subscriptions_user_id_idx
  on public.nexus_push_subscriptions(user_id);

alter table public.nexus_push_subscriptions enable row level security;
revoke all on public.nexus_push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.nexus_push_subscriptions to authenticated;

drop policy if exists "push subscriptions read own" on public.nexus_push_subscriptions;
create policy "push subscriptions read own"
on public.nexus_push_subscriptions for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "push subscriptions insert own" on public.nexus_push_subscriptions;
create policy "push subscriptions insert own"
on public.nexus_push_subscriptions for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "push subscriptions update own" on public.nexus_push_subscriptions;
create policy "push subscriptions update own"
on public.nexus_push_subscriptions for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "push subscriptions delete own" on public.nexus_push_subscriptions;
create policy "push subscriptions delete own"
on public.nexus_push_subscriptions for delete to authenticated
using ((select auth.uid()) = user_id);
