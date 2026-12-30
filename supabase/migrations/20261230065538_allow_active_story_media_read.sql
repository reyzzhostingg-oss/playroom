drop policy if exists nexus_story_active_media_read on storage.objects;
create policy nexus_story_active_media_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'stories'
  and exists (
    select 1 from public.nexus_stories s
    where s.media_url = storage.objects.name
      and s.expires_at > now()
  )
);
