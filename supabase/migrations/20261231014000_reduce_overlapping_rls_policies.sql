-- Preserve existing access semantics while avoiding overlapping permissive RLS policies.

-- App settings: signed-in users can read; admins retain write management.
drop policy if exists "admins manage app settings" on public.nexus_app_settings;
create policy "admins insert app settings" on public.nexus_app_settings
  for insert to authenticated with check (private.nexus_is_admin());
create policy "admins update app settings" on public.nexus_app_settings
  for update to authenticated using (private.nexus_is_admin()) with check (private.nexus_is_admin());
create policy "admins delete app settings" on public.nexus_app_settings
  for delete to authenticated using (private.nexus_is_admin());

-- Feature flags: signed-in users can read; admins retain write management.
drop policy if exists "admins manage feature flags" on public.nexus_feature_flags;
create policy "admins insert feature flags" on public.nexus_feature_flags
  for insert to authenticated with check (private.nexus_is_admin());
create policy "admins update feature flags" on public.nexus_feature_flags
  for update to authenticated using (private.nexus_is_admin()) with check (private.nexus_is_admin());
create policy "admins delete feature flags" on public.nexus_feature_flags
  for delete to authenticated using (private.nexus_is_admin());

-- Maintenance: keep public/authenticated status reads and admin-only writes.
drop policy if exists "admins manage maintenance" on public.nexus_maintenance;
create policy "admins insert maintenance" on public.nexus_maintenance
  for insert to authenticated with check (private.nexus_is_admin());
create policy "admins update maintenance" on public.nexus_maintenance
  for update to authenticated using (private.nexus_is_admin()) with check (private.nexus_is_admin());
create policy "admins delete maintenance" on public.nexus_maintenance
  for delete to authenticated using (private.nexus_is_admin());

-- Verified users: keep public-to-authenticated badge reads and admin-only writes.
drop policy if exists "admins manage verified users" on public.nexus_verified_users;
create policy "admins insert verified users" on public.nexus_verified_users
  for insert to authenticated with check (private.nexus_is_admin());
create policy "admins update verified users" on public.nexus_verified_users
  for update to authenticated using (private.nexus_is_admin()) with check (private.nexus_is_admin());
create policy "admins delete verified users" on public.nexus_verified_users
  for delete to authenticated using (private.nexus_is_admin());

-- A game participant or the owner of a seat may read that seat.
drop policy if exists "nexus_game_players_room_participant_read" on public.nexus_game_players;
drop policy if exists "players can read own seats" on public.nexus_game_players;
create policy "nexus_game_players_scoped_read" on public.nexus_game_players
  for select to authenticated
  using (
    nexus_is_game_player(room_id)
    or user_id = (select auth.uid())
  );

-- Room visibility remains the union of owner, conversation member, game participant,
-- and public waiting-room access.
drop policy if exists "game rooms readable by members" on public.nexus_game_rooms;
drop policy if exists "nexus_game_rooms_participant_read" on public.nexus_game_rooms;
drop policy if exists "nexus_game_rooms_public_waiting_read" on public.nexus_game_rooms;
create policy "nexus_game_rooms_scoped_read" on public.nexus_game_rooms
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or (
      conversation_id is not null
      and exists (
        select 1 from public.nexus_members m
        where m.conversation_id = nexus_game_rooms.conversation_id
          and m.user_id = (select auth.uid())
      )
    )
    or nexus_is_game_player(id)
    or (is_public = true and status = 'waiting')
  );

-- Keep both existing member-insert paths: conversation owners may add members,
-- while users may join themselves where the conversation permits self-joining.
drop policy if exists "nexus member owner add" on public.nexus_members;
drop policy if exists "nexus member self join" on public.nexus_members;
create policy "nexus member scoped join" on public.nexus_members
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.nexus_conversations c
      where c.id = nexus_members.conversation_id
        and c.created_by = (select auth.uid())
    )
    or (
      user_id = (select auth.uid())
      and exists (
        select 1
        from public.nexus_conversations c
        where c.id = nexus_members.conversation_id
          and (
            c.kind = 'channel'
            or c.join_code is not null
            or c.created_by = (select auth.uid())
          )
      )
    )
  );
