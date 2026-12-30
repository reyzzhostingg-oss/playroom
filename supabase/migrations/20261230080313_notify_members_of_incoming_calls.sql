
create or replace function public.nexus_notify_new_call()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.nexus_notifications(user_id,title,body,data)
  select
    m.user_id,
    case when new.call_type = 'video' then 'Panggilan video masuk' else 'Panggilan suara masuk' end,
    case when new.call_type = 'video' then 'Temanmu memulai panggilan video.' else 'Temanmu memulai panggilan suara.' end,
    jsonb_build_object(
      'type','incoming_call',
      'call_id',new.id,
      'conversation_id',new.conversation_id,
      'call_type',new.call_type
    )
  from public.nexus_members m
  where m.conversation_id = new.conversation_id
    and m.user_id <> new.started_by;

  return new;
end;
$$;

drop trigger if exists nexus_call_notify_members on public.nexus_calls;
create trigger nexus_call_notify_members
after insert on public.nexus_calls
for each row execute function public.nexus_notify_new_call();

revoke all on function public.nexus_notify_new_call() from public, anon, authenticated;
