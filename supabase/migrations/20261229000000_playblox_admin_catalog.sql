-- PLAYBLOX V1.3B: owner-only Games and Categories management.
-- Run once AFTER catalog, media, and admin foundation. No schema/data reset.
begin;

-- Existing SELECT policies (published only) stay in place.
-- Column grants intentionally exclude immutable IDs and timestamps.
grant insert (slug, name, genre, description, art_source, art_path, is_published, sort_order, featured_rank),
      update (slug, name, genre, description, art_source, art_path, is_published, sort_order, featured_rank),
      delete on public.playblox_games to authenticated;
grant insert (slug, name, kind, storefront_group, is_published, sort_order),
      update (slug, name, kind, storefront_group, is_published, sort_order),
      delete on public.playblox_catalog_categories to authenticated;

-- Separate grants/policies for each operation. A restrictive write guard also
-- protects against accidental broad permissive policies introduced later.
do $$
declare t text;
begin
  foreach t in array array['playblox_games','playblox_catalog_categories'] loop
    execute format('create policy owner_catalog_read on public.%I for select to authenticated using ((select public.playblox_is_admin()))', t);
    execute format('create policy owner_catalog_read_guard on public.%I as restrictive for select to authenticated using (is_published or (select public.playblox_is_admin()))', t);
    execute format('create policy public_catalog_read_guard on public.%I as restrictive for select to anon using (is_published)', t);
    execute format('create policy owner_catalog_insert on public.%I for insert to authenticated with check ((select public.playblox_is_admin()))', t);
    execute format('create policy owner_catalog_update on public.%I for update to authenticated using ((select public.playblox_is_admin())) with check ((select public.playblox_is_admin()))', t);
    execute format('create policy owner_catalog_delete on public.%I for delete to authenticated using ((select public.playblox_is_admin()))', t);
    execute format('create policy owner_catalog_insert_guard on public.%I as restrictive for insert to authenticated with check ((select public.playblox_is_admin()))', t);
    execute format('create policy owner_catalog_update_guard on public.%I as restrictive for update to authenticated using ((select public.playblox_is_admin())) with check ((select public.playblox_is_admin()))', t);
    execute format('create policy owner_catalog_delete_guard on public.%I as restrictive for delete to authenticated using ((select public.playblox_is_admin()))', t);
  end loop;
end $$;

-- Replace V1.2C's deny-all object guard with a narrow owner INSERT exception.
-- Public URL reads in a public bucket still work. Listing, overwriting, moving,
-- and deleting objects via anon/authenticated remain blocked for this bucket.
-- Other buckets keep their existing policies and behavior.
drop policy playblox_art_objects_guard on storage.objects;
create policy playblox_art_no_list on storage.objects
  as restrictive for select to anon, authenticated using (bucket_id <> 'playblox-art');
create policy playblox_art_no_update on storage.objects
  as restrictive for update to anon, authenticated
  using (bucket_id <> 'playblox-art') with check (bucket_id <> 'playblox-art');
create policy playblox_art_no_delete on storage.objects
  as restrictive for delete to anon, authenticated using (bucket_id <> 'playblox-art');
create policy playblox_art_anon_no_insert on storage.objects
  as restrictive for insert to anon with check (bucket_id <> 'playblox-art');
create policy playblox_art_owner_insert_guard on storage.objects
  as restrictive for insert to authenticated with check (
    bucket_id <> 'playblox-art' or (
      (select public.playblox_is_admin())
      and name ~ '^games/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]webp$'
    )
  );
create policy playblox_art_owner_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'playblox-art' and (select public.playblox_is_admin())
    and name ~ '^games/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]webp$'
  );
-- Existing playblox_art_bucket_guard is intentionally unchanged.
commit;
