create policy "nexus call signaling members receive"
on realtime.messages for select to authenticated
using (
  realtime.messages.extension in ('broadcast','presence')
  and exists (
    select 1 from public.nexus_calls c
    join public.nexus_members m on m.conversation_id = c.conversation_id
    where ('nexus-call:' || c.id::text) = (select realtime.topic())
      and m.user_id = (select auth.uid())
  )
);

create policy "nexus call signaling members send"
on realtime.messages for insert to authenticated
with check (
  realtime.messages.extension in ('broadcast','presence')
  and exists (
    select 1 from public.nexus_calls c
    join public.nexus_members m on m.conversation_id = c.conversation_id
    where ('nexus-call:' || c.id::text) = (select realtime.topic())
      and m.user_id = (select auth.uid())
  )
);