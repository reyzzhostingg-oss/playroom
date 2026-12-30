grant select, insert, update, delete on public.nexus_app_settings to authenticated;
grant select, insert, update, delete on public.nexus_feature_flags to authenticated;
grant select, insert, update, delete on public.nexus_maintenance to authenticated;

grant select, insert, update, delete on public.nexus_verified_users to authenticated;
drop policy if exists "admins manage verified users" on public.nexus_verified_users;
create policy "admins manage verified users"
on public.nexus_verified_users for all to authenticated
using (private.nexus_is_admin())
with check (private.nexus_is_admin());

grant insert on public.nexus_admin_logs to authenticated;
drop policy if exists "admins create audit logs" on public.nexus_admin_logs;
create policy "admins create audit logs"
on public.nexus_admin_logs for insert to authenticated
with check (private.nexus_is_admin());
