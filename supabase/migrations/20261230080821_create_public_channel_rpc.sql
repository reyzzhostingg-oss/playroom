create or replace function public.nexus_create_public_channel(
  p_title text,
  p_description text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_channel_id uuid;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  if p_title is null or char_length(btrim(p_title)) < 3 or char_length(btrim(p_title)) > 80 then
    raise exception 'INVALID_CHANNEL_TITLE';
  end if;
  if char_length(coalesce(p_description,'')) > 280 then
    raise exception 'INVALID_CHANNEL_DESCRIPTION';
  end if;

  insert into public.nexus_conversations(kind,title,description,created_by)
  values('channel',btrim(p_title),btrim(coalesce(p_description,'')),v_user_id)
  returning id into v_channel_id;

  insert into public.nexus_members(conversation_id,user_id,role)
  values(v_channel_id,v_user_id,'owner');

  return v_channel_id;
end;
$$;

revoke all on function public.nexus_create_public_channel(text,text) from public,anon;
grant execute on function public.nexus_create_public_channel(text,text) to authenticated;
