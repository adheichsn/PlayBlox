-- Owner-only inspection. Expected: bucket_config_ok, objects_guard_ok,
-- bucket_guard_ok, storage_rls_ok all true. No writes.
select
  exists (select 1 from storage.buckets
    where id='playblox-art' and name='playblox-art' and public is true
      and file_size_limit between 5000000 and 5242880
      and allowed_mime_types @> array['image/webp','image/png','image/jpeg','image/avif','image/gif']::text[]
      and allowed_mime_types <@ array['image/webp','image/png','image/jpeg','image/avif','image/gif']::text[]
  ) as bucket_config_ok,
  exists (select 1 from pg_policies where schemaname='storage' and tablename='objects'
    and policyname='playblox_art_objects_guard' and permissive='RESTRICTIVE'
    and cmd='ALL' and roles @> array['anon','authenticated']::name[]
    and qual like '%bucket_id%<>%playblox-art%' and with_check like '%bucket_id%<>%playblox-art%'
  ) as objects_guard_ok,
  exists (select 1 from pg_policies where schemaname='storage' and tablename='buckets'
    and policyname='playblox_art_bucket_guard' and permissive='RESTRICTIVE'
    and cmd='ALL' and roles @> array['anon','authenticated']::name[]
    and qual like '%id%<>%playblox-art%' and with_check like '%id%<>%playblox-art%'
  ) as bucket_guard_ok,
  (select count(*)=2 and bool_and(relrowsecurity) from pg_class
    where oid in ('storage.objects'::regclass,'storage.buckets'::regclass)) as storage_rls_ok;
