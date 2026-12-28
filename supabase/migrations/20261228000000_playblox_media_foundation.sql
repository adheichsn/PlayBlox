-- V1.2C: apply once AFTER creating the public playblox-art bucket in Dashboard.
-- No catalog changes, no seed, no Storage object metadata modification.
begin;
do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'playblox-art' and name = 'playblox-art'
      and public is true and file_size_limit between 5000000 and 5242880
      and allowed_mime_types @> array['image/webp','image/png','image/jpeg','image/avif','image/gif']::text[]
      and allowed_mime_types <@ array['image/webp','image/png','image/jpeg','image/avif','image/gif']::text[]
  ) then
    raise exception 'Create playblox-art in Storage Dashboard: public, 5 MiB, five raster MIME types; see setup guide';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'storage.objects'::regclass)
     or not (select relrowsecurity from pg_class where oid = 'storage.buckets'::regclass) then
    raise exception 'Storage RLS must already be enabled';
  end if;
end
$$;
-- Restrictive policies defend even if a broad permissive policy exists elsewhere.
-- Public object URL downloads use the public-bucket serving path, not list access.
create policy playblox_art_objects_guard on storage.objects
  as restrictive for all to anon, authenticated
  using (bucket_id <> 'playblox-art')
  with check (bucket_id <> 'playblox-art');
create policy playblox_art_bucket_guard on storage.buckets
  as restrictive for all to anon, authenticated
  using (id <> 'playblox-art')
  with check (id <> 'playblox-art');
commit;
