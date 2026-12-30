-- Keep the maintenance gate callable anonymously without SECURITY DEFINER.
grant select (id, enabled, message) on public.nexus_maintenance to anon, authenticated;

drop policy if exists "public can read maintenance status" on public.nexus_maintenance;
create policy "public can read maintenance status"
on public.nexus_maintenance
for select
to anon
using (id = true);

create or replace function public.nexus_maintenance_status()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'enabled', coalesce(m.enabled, false),
    'message', coalesce(m.message, 'NEXUS CHAT sedang dalam pemeliharaan.')
  )
  from (select true as id) singleton
  left join public.nexus_maintenance m on m.id = singleton.id;
$$;

revoke all on function public.nexus_maintenance_status() from public, anon, authenticated;
grant execute on function public.nexus_maintenance_status() to anon, authenticated;
