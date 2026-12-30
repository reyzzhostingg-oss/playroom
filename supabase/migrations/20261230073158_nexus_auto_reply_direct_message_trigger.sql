create table if not exists public.nexus_auto_reply_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.nexus_conversations(id) on delete cascade,
  last_replied_at timestamptz not null default now(),
  primary key (user_id, conversation_id)
);
alter table public.nexus_auto_reply_log enable row level security;
revoke all on public.nexus_auto_reply_log from anon, authenticated;

create or replace function public.nexus_process_auto_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_target record;
  v_allowed uuid;
begin
  if new.reply_to is not null or new.sender_id is null then return new; end if;

  select c.kind into v_kind
  from public.nexus_conversations c
  where c.id = new.conversation_id;

  if v_kind is distinct from 'direct' then return new; end if;

  for v_target in
    select m.user_id, ar.message
    from public.nexus_members m
    join public.nexus_auto_replies ar on ar.user_id = m.user_id
    where m.conversation_id = new.conversation_id
      and m.user_id <> new.sender_id
      and ar.enabled = true
  loop
    v_allowed := null;
    insert into public.nexus_auto_reply_log(user_id, conversation_id, last_replied_at)
    values (v_target.user_id, new.conversation_id, now())
    on conflict (user_id, conversation_id) do update
      set last_replied_at = excluded.last_replied_at
      where public.nexus_auto_reply_log.last_replied_at < now() - interval '12 hours'
    returning user_id into v_allowed;

    if v_allowed is not null then
      insert into public.nexus_messages(conversation_id, sender_id, body, reply_to)
      values (new.conversation_id, v_target.user_id, v_target.message, new.id);
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists nexus_message_auto_reply on public.nexus_messages;
create trigger nexus_message_auto_reply after insert on public.nexus_messages
for each row execute function public.nexus_process_auto_reply();
revoke all on function public.nexus_process_auto_reply() from public, anon, authenticated;
