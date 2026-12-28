-- Read-only verification after V1.3C (run as project owner).
-- All result columns should be true. Replaces the V1.2A/V1.2C policy
-- shape checks for the two writable catalog tables and artwork bucket.
with managed as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_class c where c.oid in
    ('public.playblox_games'::regclass, 'public.playblox_catalog_categories'::regclass)
), locked as (
  select c.oid, c.relrowsecurity from pg_class c where c.oid in
    ('public.playblox_robux_methods'::regclass,
     'public.playblox_homepage_banners'::regclass, 'public.playblox_announcements'::regclass)
)
select
  (select count(*)=1 from playblox_private.admin_owner) as owner_ready,
  (select count(*)=2 and bool_and(relrowsecurity and
    has_column_privilege('authenticated',oid,'name','INSERT') and has_column_privilege('authenticated',oid,'name','UPDATE') and
    has_table_privilege('authenticated',oid,'DELETE') and
    not has_column_privilege('authenticated',oid,'id','INSERT,UPDATE') and
    not has_table_privilege('anon',oid,'INSERT,UPDATE,DELETE') and
    not has_any_column_privilege('anon',oid,'INSERT,UPDATE')
  ) from managed) as catalog_grants_ok,
  (select count(*)=16 from pg_policies where schemaname='public'
    and tablename in ('playblox_games','playblox_catalog_categories')
    and policyname in ('owner_catalog_read','owner_catalog_insert','owner_catalog_update','owner_catalog_delete',
      'owner_catalog_read_guard','owner_catalog_insert_guard','owner_catalog_update_guard','owner_catalog_delete_guard')
    and roles = array['authenticated']::name[]
    and (coalesce(qual,'') like '%playblox_is_admin%' or coalesce(with_check,'') like '%playblox_is_admin%')
    and ((policyname like '%_guard' and permissive='RESTRICTIVE') or
         (policyname not like '%_guard' and permissive='PERMISSIVE'))) as catalog_owner_policies_ok,
  (select count(*)=2 from pg_policies where schemaname='public'
    and policyname in ('playblox_games_public_read','playblox_categories_public_read')
    and cmd='SELECT' and qual='is_published'
    and roles @> array['anon','authenticated']::name[]) as public_read_ok,
  (select count(*)=2 from pg_policies where schemaname='public' and tablename in ('playblox_games','playblox_catalog_categories') and policyname='public_catalog_read_guard' and permissive='RESTRICTIVE' and cmd='SELECT' and qual='is_published' and roles=array['anon']::name[]) as public_draft_guard_ok,
  (select count(*)=3 and bool_and(relrowsecurity and
    not has_table_privilege('anon', oid,'INSERT,UPDATE,DELETE,TRUNCATE') and
    not has_table_privilege('authenticated',oid,'INSERT,UPDATE,DELETE,TRUNCATE') and
    not has_any_column_privilege('anon',oid,'INSERT,UPDATE') and
    not has_any_column_privilege('authenticated',oid,'INSERT,UPDATE')
  ) from locked) as future_modules_locked,
  exists (select 1 from storage.buckets where id='playblox-art' and public is true
    and file_size_limit between 5000000 and 5242880
    and allowed_mime_types @> array['image/webp','image/png','image/jpeg','image/avif','image/gif']::text[]
    and allowed_mime_types <@ array['image/webp','image/png','image/jpeg','image/avif','image/gif']::text[]) as bucket_config_ok,
  (select count(*)=5 from pg_policies where schemaname='storage' and tablename='objects'
    and permissive='RESTRICTIVE' and policyname in ('playblox_art_no_list','playblox_art_no_update','playblox_art_no_delete',
    'playblox_art_anon_no_insert','playblox_art_owner_insert_guard')) as storage_guards_ok,
  exists (select 1 from pg_policies where schemaname='storage' and tablename='objects'
    and policyname='playblox_art_owner_insert' and cmd='INSERT' and roles=array['authenticated']::name[]
    and with_check like '%playblox_is_admin%' and with_check like '%games|products%') as storage_owner_insert_ok,
  exists (select 1 from pg_policies where schemaname='storage' and tablename='buckets'
    and policyname='playblox_art_bucket_guard' and permissive='RESTRICTIVE') as bucket_guard_ok,
  (select relrowsecurity and has_table_privilege('authenticated',oid,'DELETE')
    and has_column_privilege('authenticated',oid,'stock_quantity','INSERT')
    and has_column_privilege('authenticated',oid,'compare_at_price_idr','UPDATE')
    and not has_column_privilege('authenticated',oid,'kind','UPDATE')
    and not has_column_privilege('authenticated',oid,'robux_method_id','INSERT,UPDATE')
    and not has_column_privilege('authenticated',oid,'robux_amount','INSERT,UPDATE')
    and not has_column_privilege('authenticated',oid,'id','INSERT,UPDATE')
    and not has_any_column_privilege('anon',oid,'INSERT,UPDATE')
    and not has_table_privilege('anon',oid,'DELETE,TRUNCATE')
    and not has_table_privilege('authenticated',oid,'TRUNCATE')
    from pg_class where oid='public.playblox_products'::regclass) as products_grants_ok,
  (select count(*)=8 from pg_policies where schemaname='public' and tablename='playblox_products'
    and policyname in ('owner_product_read','owner_product_insert','owner_product_update','owner_product_delete',
      'owner_product_read_guard','owner_product_insert_guard','owner_product_update_guard','owner_product_delete_guard')
    and roles=array['authenticated']::name[]
    and (coalesce(qual,'') || coalesce(with_check,'')) like '%playblox_is_admin%'
    and (coalesce(qual,'') || coalesce(with_check,'')) like '%game_item%'
    and ((policyname like '%_guard' and permissive='RESTRICTIVE') or
      (policyname not like '%_guard' and permissive='PERMISSIVE'))) as product_owner_policies_ok,
  exists (select 1 from pg_policies where schemaname='public' and tablename='playblox_products'
    and policyname='public_product_read_guard' and roles=array['anon']::name[]
    and cmd='SELECT' and permissive='RESTRICTIVE' and qual like '%is_published%'
    and qual like '%playblox_catalog_categories%' and qual like '%playblox_games%'
    and qual like '%playblox_robux_methods%') as product_public_guard_ok,
  (select count(*)=2 from pg_constraint where conrelid='public.playblox_products'::regclass
    and conname in ('playblox_products_compare_price_valid','playblox_products_stock_valid') and convalidated) as product_constraints_ok,
  (select count(*)=2 and bool_and(relrowsecurity) from pg_class where oid in
    ('storage.objects'::regclass,'storage.buckets'::regclass)) as storage_rls_ok;
