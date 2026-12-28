-- V1.3C: owner-only game item products. Apply once after V1.3B.
-- No seed/reset, no checkout, no package/method writes.
begin;
alter table public.playblox_products
  add column compare_at_price_idr integer,
  add column stock_quantity integer,
  add column is_featured boolean not null default false,
  add constraint playblox_products_compare_price_valid check (compare_at_price_idr is null or compare_at_price_idr > price_idr),
  add constraint playblox_products_stock_valid check (stock_quantity is null or stock_quantity >= 0);
create index playblox_products_admin_list_idx on public.playblox_products(kind, sort_order, id);

grant insert (kind, slug, category_id, game_id, name, description, price_idr, compare_at_price_idr, stock_quantity, is_featured, availability, is_published, sort_order, art_source, art_path),
      update (slug, category_id, game_id, name, description, price_idr, compare_at_price_idr, stock_quantity, is_featured, availability, is_published, sort_order, art_source, art_path),
      delete on public.playblox_products to authenticated;

-- Owner can see draft game items, but cannot write Robux rows even if another
-- permissive policy is later added. Existing public policy remains.
create policy owner_product_read on public.playblox_products for select to authenticated
  using (kind = 'game_item' and (select public.playblox_is_admin()));
create policy owner_product_insert on public.playblox_products for insert to authenticated
  with check (kind = 'game_item' and (select public.playblox_is_admin()));
create policy owner_product_update on public.playblox_products for update to authenticated
  using (kind = 'game_item' and (select public.playblox_is_admin()))
  with check (kind = 'game_item' and (select public.playblox_is_admin()));
create policy owner_product_delete on public.playblox_products for delete to authenticated
  using (kind = 'game_item' and (select public.playblox_is_admin()));
create policy owner_product_insert_guard on public.playblox_products as restrictive for insert to authenticated
  with check (kind = 'game_item' and (select public.playblox_is_admin()));
create policy owner_product_update_guard on public.playblox_products as restrictive for update to authenticated
  using (kind = 'game_item' and (select public.playblox_is_admin()))
  with check (kind = 'game_item' and (select public.playblox_is_admin()));
create policy owner_product_delete_guard on public.playblox_products as restrictive for delete to authenticated
  using (kind = 'game_item' and (select public.playblox_is_admin()));

-- Reuse the original published + parent relation predicate for restrictive
-- read policies so broad permissive policies cannot reveal unpublished rows.
do $$
declare visible text;
begin
  select qual into strict visible from pg_policies where schemaname='public'
    and tablename='playblox_products' and policyname='playblox_products_public_read';
  execute format('create policy public_product_read_guard on public.playblox_products as restrictive for select to anon using (%s)', visible);
  execute format('create policy owner_product_read_guard on public.playblox_products as restrictive for select to authenticated using ((kind = ''game_item'' and (select public.playblox_is_admin())) or (%s))', visible);
end $$;

-- Expand only the existing immutable owner upload namespace; no list,
-- update, delete, or additional bucket permission is introduced.
alter policy playblox_art_owner_insert_guard on storage.objects with check (
  bucket_id <> 'playblox-art' or (
    (select public.playblox_is_admin())
    and name ~ '^(games|products)/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]webp$'
  )
);
alter policy playblox_art_owner_insert on storage.objects with check (
  bucket_id = 'playblox-art' and (select public.playblox_is_admin())
  and name ~ '^(games|products)/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]webp$'
);
commit;
