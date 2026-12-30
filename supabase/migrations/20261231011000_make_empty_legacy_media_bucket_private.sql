-- The legacy public bucket is unused by the current client and contains no objects.
-- Keep it available for compatibility, but disable anonymous public reads.
do $$
begin
  if exists (select 1 from storage.objects where bucket_id='nexus-media') then
    raise exception 'LEGACY_NEXUS_MEDIA_BUCKET_NOT_EMPTY';
  end if;
  update storage.buckets set public=false where id='nexus-media';
end;
$$;
