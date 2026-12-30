alter table public.nexus_user_roles drop constraint if exists nexus_user_roles_role_check;
alter table public.nexus_user_roles add constraint nexus_user_roles_role_check
  check (role = any (array['owner','super_admin','admin','moderator','support','user']));

create or replace function private.set_nexus_user_role(p_target_user_id uuid, p_new_role text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_role text;
  v_old_role text;
begin
  if v_actor_id is null then raise exception 'UNAUTHORIZED' using errcode = '42501'; end if;
  if p_new_role not in ('owner','super_admin','admin','moderator','support','user') then raise exception 'INVALID_ROLE' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(81726354);
  select r.role into v_actor_role from public.nexus_user_roles r where r.user_id = v_actor_id;
  if v_actor_role is distinct from 'owner' then raise exception 'OWNER_REQUIRED' using errcode = '42501'; end if;
  if p_target_user_id = v_actor_id then raise exception 'CANNOT_CHANGE_OWN_ROLE' using errcode = '22023'; end if;
  select r.role into v_old_role from public.nexus_user_roles r where r.user_id = p_target_user_id for update;
  if v_old_role = 'owner' and p_new_role <> 'owner' then
    if (select count(*) from public.nexus_user_roles where role = 'owner') <= 1 then raise exception 'LAST_OWNER_PROTECTED' using errcode = '23514'; end if;
  end if;
  insert into public.nexus_user_roles(user_id, role, permissions, updated_at)
  values (p_target_user_id, p_new_role, '{}'::jsonb, pg_catalog.now())
  on conflict (user_id) do update set role = excluded.role, permissions = '{}'::jsonb, updated_at = pg_catalog.now();
  insert into public.nexus_admin_logs(actor_id, action, target_type, target_id, metadata)
  values (v_actor_id, 'user_role_changed', 'user', p_target_user_id::text,
    pg_catalog.jsonb_build_object('old_role', coalesce(v_old_role,'user'), 'new_role', p_new_role));
  return pg_catalog.jsonb_build_object('user_id', p_target_user_id, 'old_role', coalesce(v_old_role,'user'), 'new_role', p_new_role);
end; $$;
revoke all on function private.set_nexus_user_role(uuid,text) from public, anon;
grant execute on function private.set_nexus_user_role(uuid,text) to authenticated;

create or replace function public.set_nexus_user_role(p_target_user_id uuid, p_new_role text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.set_nexus_user_role(p_target_user_id, p_new_role);
$$;
revoke all on function public.set_nexus_user_role(uuid,text) from public, anon;
grant execute on function public.set_nexus_user_role(uuid,text) to authenticated;