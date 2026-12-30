create or replace function public.nexus_create_direct_conversation(other_user uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  me uuid := auth.uid();
  cid uuid;
begin
  if me is null or other_user is null or other_user = me then raise exception 'Invalid user'; end if;
  if not exists(select 1 from public.nexus_profiles where id = other_user) then raise exception 'User not found'; end if;
  if not exists(
    select 1 from public.nexus_friend_requests r
    where ((r.sender_id=me and r.receiver_id=other_user) or (r.sender_id=other_user and r.receiver_id=me))
      and r.status='accepted'
  ) then raise exception 'Friendship required'; end if;
  if exists(select 1 from public.nexus_blocks b where (b.blocker_id=me and b.blocked_id=other_user) or (b.blocker_id=other_user and b.blocked_id=me))
    then raise exception 'Conversation unavailable'; end if;
  select c.id into cid
  from public.nexus_conversations c
  join public.nexus_members a on a.conversation_id=c.id and a.user_id=me
  join public.nexus_members b on b.conversation_id=c.id and b.user_id=other_user
  where c.kind='direct' limit 1;
  if cid is null then
    insert into public.nexus_conversations(kind,created_by) values('direct',me) returning id into cid;
    insert into public.nexus_members(conversation_id,user_id,role)
    values(cid,me,'member'),(cid,other_user,'member');
  end if;
  return cid;
end;
$function$;
revoke all on function public.nexus_create_direct_conversation(uuid) from public,anon;
grant execute on function public.nexus_create_direct_conversation(uuid) to authenticated;
