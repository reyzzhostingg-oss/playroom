
create policy "authenticated users read achievement catalog"
on public.nexus_achievement_catalog
for select to authenticated
using (true);

create policy "users read own achievements"
on public.nexus_user_achievements
for select to authenticated
using (auth.uid() = user_id);

create policy "authenticated users read active mission definitions"
on public.nexus_daily_mission_definitions
for select to authenticated
using (active = true);

create policy "users read own daily mission claims"
on public.nexus_daily_mission_claims
for select to authenticated
using (auth.uid() = user_id);
