create or replace function public.nexus_maintenance_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'enabled', coalesce(m.enabled, false),
    'message', coalesce(m.message, 'NEXUS CHAT sedang dalam pemeliharaan.'),
    'is_admin', private.nexus_is_admin()
  )
  from (select true as id) singleton
  left join public.nexus_maintenance m on m.id = singleton.id;
$$;

revoke all on function public.nexus_maintenance_status() from public;
grant execute on function public.nexus_maintenance_status() to anon, authenticated;
