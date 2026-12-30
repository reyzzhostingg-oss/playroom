create or replace function public.nexus_add_group_member(
  p_conversation_id uuid,
  p_target_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_kind text;
  v_owner uuid;
  v_profile record;
begin
  if v_actor is null then raise exception 'UNAUTHORIZED'; end if;
  if p_conversation_id is null or p_target_user_id is null or p_target_user_id = v_actor then
    raise exception 'INVALID_USER';
  end if;

  select c.kind,c.created_by into v_kind,v_owner
  from public.nexus_conversations c where c.id=p_conversation_id;
  if not found then raise exception 'CONVERSATION_NOT_FOUND'; end if;
  if v_kind not in ('group','channel') then raise exception 'NOT_A_GROUP_OR_CHANNEL'; end if;
  if v_owner <> v_actor then raise exception 'ONLY_GROUP_OWNER_CAN_ADD_MEMBERS'; end if;

  select p.id,p.username,p.display_name into v_profile
  from public.nexus_profiles p where p.id=p_target_user_id;
  if not found then raise exception 'USER_NOT_FOUND'; end if;

  if not exists(
    select 1 from public.nexus_friend_requests r
    where ((r.sender_id=v_actor and r.receiver_id=p_target_user_id)
        or (r.sender_id=p_target_user_id and r.receiver_id=v_actor))
      and r.status='accepted'
  ) then raise exception 'FRIENDSHIP_REQUIRED'; end if;

  if exists(
    select 1 from public.nexus_blocks b
    where (b.blocker_id=v_actor and b.blocked_id=p_target_user_id)
       or (b.blocker_id=p_target_user_id and b.blocked_id=v_actor)
  ) then raise exception 'USER_UNAVAILABLE'; end if;

  insert into public.nexus_members(conversation_id,user_id,role)
  values(p_conversation_id,p_target_user_id,'member');

  insert into public.nexus_notifications(user_id,title,body,data)
  values(
    p_target_user_id,
    'Ditambahkan ke grup',
    case when v_kind='channel' then 'Kamu ditambahkan ke channel NEXUS CHAT.' else 'Kamu ditambahkan ke grup NEXUS CHAT.' end,
    jsonb_build_object('type','group_invite','conversation_id',p_conversation_id)
  );

  return jsonb_build_object('user_id',v_profile.id,'username',v_profile.username,'display_name',v_profile.display_name);
exception
  when unique_violation then raise exception 'ALREADY_MEMBER';
end;
$$;
revoke all on function public.nexus_add_group_member(uuid,uuid) from public,anon;
grant execute on function public.nexus_add_group_member(uuid,uuid) to authenticated;
