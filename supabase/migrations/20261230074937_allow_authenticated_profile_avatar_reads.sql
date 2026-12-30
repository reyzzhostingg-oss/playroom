drop policy if exists nexus_avatar_profile_read on storage.objects;
create policy nexus_avatar_profile_read
on storage.objects for select to authenticated
using (
  bucket_id = 'avatars'
  and exists (
    select 1
    from public.nexus_profiles p
    where p.avatar_url = storage.objects.name
  )
);
