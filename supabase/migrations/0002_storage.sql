-- 0002_storage.sql
-- Player portraits: one public-read bucket, 1024x1024 WebP, stored file capped at 1.5 MB.
-- Run after 0001_builder_accounts.sql. Plain-words review: handoff/SQL-REVIEW.md.
--
-- Object path: <user_id>/<character_id>/<random>.webp  (a new name on every change; the browser deletes the old one)
-- Public read means an image loads by its URL without signing in (shared sheets show it). The URL holds two UUIDs and
-- a random name, so it cannot be guessed; listing the bucket still needs the select policy (your own folder only).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portraits', 'portraits', true, 1572864, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- storage.objects already has RLS on. Four policies, signed-in players only, own folder only, exactly two folders deep.
create policy portraits_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'portraits'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and array_length(storage.foldername(name), 1) = 2
              and lower(storage.extension(name)) = 'webp');

create policy portraits_select on storage.objects for select to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy portraits_update on storage.objects for update to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'portraits'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and array_length(storage.foldername(name), 1) = 2
              and lower(storage.extension(name)) = 'webp');

create policy portraits_delete on storage.objects for delete to authenticated
  using (bucket_id = 'portraits' and (storage.foldername(name))[1] = (select auth.uid())::text);
