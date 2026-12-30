create table if not exists public.nexus_ai_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Percakapan baru' check (char_length(btrim(title)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.nexus_ai_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.nexus_ai_threads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(btrim(content)) between 1 and 12000),
  created_at timestamptz not null default now()
);
create index if not exists nexus_ai_threads_user_updated_idx on public.nexus_ai_threads(user_id,updated_at desc);
create index if not exists nexus_ai_messages_thread_created_idx on public.nexus_ai_messages(thread_id,created_at asc);
create index if not exists nexus_ai_messages_user_created_idx on public.nexus_ai_messages(user_id,created_at desc);
alter table public.nexus_ai_threads enable row level security;
alter table public.nexus_ai_messages enable row level security;
revoke all on public.nexus_ai_threads from anon,authenticated;
revoke all on public.nexus_ai_messages from anon,authenticated;
grant select,insert,update,delete on public.nexus_ai_threads to authenticated;
grant select,insert on public.nexus_ai_messages to authenticated;
drop policy if exists "nexus ai threads own read" on public.nexus_ai_threads;
create policy "nexus ai threads own read" on public.nexus_ai_threads for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists "nexus ai threads own create" on public.nexus_ai_threads;
create policy "nexus ai threads own create" on public.nexus_ai_threads for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists "nexus ai threads own update" on public.nexus_ai_threads;
create policy "nexus ai threads own update" on public.nexus_ai_threads for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists "nexus ai threads own delete" on public.nexus_ai_threads;
create policy "nexus ai threads own delete" on public.nexus_ai_threads for delete to authenticated using (user_id=(select auth.uid()));
drop policy if exists "nexus ai messages own read" on public.nexus_ai_messages;
create policy "nexus ai messages own read" on public.nexus_ai_messages for select to authenticated using (
 user_id=(select auth.uid()) and exists(select 1 from public.nexus_ai_threads t where t.id=thread_id and t.user_id=(select auth.uid()))
);
drop policy if exists "nexus ai messages own create" on public.nexus_ai_messages;
create policy "nexus ai messages own create" on public.nexus_ai_messages for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select 1 from public.nexus_ai_threads t where t.id=thread_id and t.user_id=(select auth.uid()))
);
create or replace function public.nexus_ai_touch_thread()
returns trigger language plpgsql set search_path = ''
as $$
begin
 update public.nexus_ai_threads set updated_at=now() where id=new.thread_id and user_id=new.user_id;
 return new;
end;
$$;
drop trigger if exists nexus_ai_touch_thread_after_message on public.nexus_ai_messages;
create trigger nexus_ai_touch_thread_after_message after insert on public.nexus_ai_messages
for each row execute function public.nexus_ai_touch_thread();
revoke all on function public.nexus_ai_touch_thread() from public,anon,authenticated;