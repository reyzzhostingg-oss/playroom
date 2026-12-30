drop policy if exists "nexus community posts members create" on public.nexus_community_posts;
create policy "nexus community posts members create"
on public.nexus_community_posts for insert to authenticated
with check (
  author_id = (select auth.uid())
  and exists (select 1 from public.nexus_community_members m
    where m.community_id = nexus_community_posts.community_id
      and m.user_id = (select auth.uid()))
);

drop policy if exists "nexus community posts author update" on public.nexus_community_posts;
create policy "nexus community posts author update"
on public.nexus_community_posts for update to authenticated
using (author_id = (select auth.uid()))
with check (
  author_id = (select auth.uid())
  and exists (select 1 from public.nexus_community_members m
    where m.community_id = nexus_community_posts.community_id
      and m.user_id = (select auth.uid()))
);

drop policy if exists "nexus community posts author or moderator delete" on public.nexus_community_posts;
create policy "nexus community posts author or moderator delete"
on public.nexus_community_posts for delete to authenticated
using (
  author_id = (select auth.uid())
  or exists (select 1 from public.nexus_community_members m
    where m.community_id = nexus_community_posts.community_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner','moderator'))
);
