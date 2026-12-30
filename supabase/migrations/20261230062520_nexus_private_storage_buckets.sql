-- NEXUS CHAT private cloud storage buckets.
-- Existing nexus-media bucket is intentionally left untouched.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars','avatars',false,10485760,array['image/jpeg','image/png','image/webp','image/avif']),
  ('covers','covers',false,15728640,array['image/jpeg','image/png','image/webp','image/avif']),
  ('chat-media','chat-media',false,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','application/pdf','text/plain']),
  ('stories','stories',false,52428800,array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm']),
  ('attachments','attachments',false,52428800,array['application/pdf','text/plain','application/zip','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('voice-notes','voice-notes',false,26214400,array['audio/mpeg','audio/mp4','audio/ogg','audio/webm','audio/wav']),
  ('community-media','community-media',false,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm']),
  ('cosmetics','cosmetics',false,10485760,array['image/png','image/webp','image/avif'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create or replace function public.nexus_safe_uuid(value text)
returns uuid language plpgsql immutable strict set search_path=pg_catalog,pg_temp as $$
begin return value::uuid;
exception when invalid_text_representation then return null;
end;
$$;
revoke all on function public.nexus_safe_uuid(text) from public;
grant execute on function public.nexus_safe_uuid(text) to authenticated;

drop policy if exists nexus_storage_owner_select on storage.objects;
create policy nexus_storage_owner_select on storage.objects for select to authenticated
using (bucket_id in ('avatars','covers','stories','attachments','voice-notes','community-media','cosmetics') and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists nexus_storage_owner_insert on storage.objects;
create policy nexus_storage_owner_insert on storage.objects for insert to authenticated
with check (bucket_id in ('avatars','covers','stories','attachments','voice-notes','community-media','cosmetics') and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists nexus_storage_owner_update on storage.objects;
create policy nexus_storage_owner_update on storage.objects for update to authenticated
using (bucket_id in ('avatars','covers','stories','attachments','voice-notes','community-media','cosmetics') and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id in ('avatars','covers','stories','attachments','voice-notes','community-media','cosmetics') and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists nexus_storage_owner_delete on storage.objects;
create policy nexus_storage_owner_delete on storage.objects for delete to authenticated
using (bucket_id in ('avatars','covers','stories','attachments','voice-notes','community-media','cosmetics') and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists nexus_chat_media_member_read on storage.objects;
create policy nexus_chat_media_member_read on storage.objects for select to authenticated
using (bucket_id='chat-media' and public.nexus_is_member(public.nexus_safe_uuid((storage.foldername(name))[1])));
drop policy if exists nexus_chat_media_member_upload on storage.objects;
create policy nexus_chat_media_member_upload on storage.objects for insert to authenticated
with check (bucket_id='chat-media' and public.nexus_is_member(public.nexus_safe_uuid((storage.foldername(name))[1])) and (storage.foldername(name))[2]=auth.uid()::text);
drop policy if exists nexus_chat_media_uploader_update on storage.objects;
create policy nexus_chat_media_uploader_update on storage.objects for update to authenticated
using (bucket_id='chat-media' and (storage.foldername(name))[2]=auth.uid()::text)
with check (bucket_id='chat-media' and public.nexus_is_member(public.nexus_safe_uuid((storage.foldername(name))[1])) and (storage.foldername(name))[2]=auth.uid()::text);
drop policy if exists nexus_chat_media_uploader_delete on storage.objects;
create policy nexus_chat_media_uploader_delete on storage.objects for delete to authenticated
using (bucket_id='chat-media' and (storage.foldername(name))[2]=auth.uid()::text);
