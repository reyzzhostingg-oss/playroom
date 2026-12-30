drop policy if exists "nexus community posts author update" on public.nexus_community_posts;
create policy "nexus community posts author update"
on public.nexus_community_posts for update to authenticated
using (author_id = (select auth.uid()))
with check (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.nexus_community_members m
    where m.community_id = nexus_community_posts.community_id
      and m.user_id = (select auth.uid())
  )
);