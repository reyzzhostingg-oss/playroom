grant update (status, ended_at) on public.nexus_calls to authenticated;

drop policy if exists "members update calls" on public.nexus_calls;
create policy "members update calls"
on public.nexus_calls for update to authenticated
using (
  exists (
    select 1 from public.nexus_members m
    where m.conversation_id = nexus_calls.conversation_id
      and m.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.nexus_members m
    where m.conversation_id = nexus_calls.conversation_id
      and m.user_id = (select auth.uid())
  )
);

alter publication supabase_realtime add table public.nexus_calls;