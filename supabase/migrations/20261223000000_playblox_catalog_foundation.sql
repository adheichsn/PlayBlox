-- PLAYBLOX V1.2A | Clean catalog foundation.
-- Apply ONCE to a dedicated Supabase project, as the project owner.
-- This migration creates schema only; it does not seed or delete business data.
-- If a name already exists, the transaction fails rather than silently changing it.

begin;

create function public.playblox_touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.clock_timestamp();
  return new;
end;
$$;

create table public.playblox_games (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  genre text not null check (char_length(btrim(genre)) between 1 and 60),
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  art_source text not null default 'local' check (art_source in ('local', 'storage')),
  art_path text,
  is_published boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  featured_rank integer check (featured_rank >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint playblox_games_art_valid check (
    art_path is null or (
      char_length(art_path) <= 512 and position('..' in art_path) = 0 and
      ((art_source = 'local' and art_path ~ '^/art/[A-Za-z0-9_-]+(/[A-Za-z0-9_.-]+)*$')
       or (art_source = 'storage' and art_path ~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_.-]+)*$'))
    )
  )
);

create table public.playblox_catalog_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  kind text not null check (kind in ('game_item', 'robux')),
  storefront_group text not null check (storefront_group in ('gamepass', 'items', 'robux')),
  is_published boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint playblox_category_kind_key unique (id, kind),
  constraint playblox_category_group_valid check (
    (kind = 'game_item' and storefront_group in ('gamepass', 'items'))
    or (kind = 'robux' and storefront_group = 'robux')
  )
);

create table public.playblox_robux_methods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(code) <= 80 and code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  description text not null check (char_length(btrim(description)) between 1 and 1000),
  recipient_type text not null check (recipient_type in ('username', 'voucher')),
  is_published boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  custom_amount_enabled boolean not null default false,
  custom_min_amount integer,
  custom_max_amount integer,
  custom_step integer,
  custom_unit_price_idr integer,
  sla_min_days integer,
  sla_max_days integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint playblox_methods_custom_valid check (
    (
      not custom_amount_enabled
      and custom_min_amount is null and custom_max_amount is null
      and custom_step is null and custom_unit_price_idr is null
    )
    or (
      custom_amount_enabled
      and custom_min_amount is not null and custom_max_amount is not null
      and custom_step is not null and custom_unit_price_idr is not null
      and custom_min_amount > 0 and custom_max_amount >= custom_min_amount
      and custom_max_amount <= 1000000
      and custom_step > 0 and custom_step <= custom_max_amount
      and custom_unit_price_idr > 0
      and custom_max_amount::bigint * custom_unit_price_idr::bigint <= 2147483647
    )
  ),
  constraint playblox_methods_sla_valid check (
    (sla_min_days is null and sla_max_days is null)
    or (sla_min_days is not null and sla_max_days is not null
        and sla_min_days >= 0 and sla_max_days >= sla_min_days)
  )
);

create table public.playblox_products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind text not null check (kind in ('game_item', 'robux')),
  category_id uuid not null,
  game_id uuid references public.playblox_games(id) on delete restrict,
  robux_method_id uuid references public.playblox_robux_methods(id) on delete restrict,
  robux_amount integer check (robux_amount between 1 and 1000000),
  name text not null check (char_length(btrim(name)) between 1 and 140),
  description text not null check (char_length(btrim(description)) between 1 and 3000),
  price_idr integer not null check (price_idr > 0),
  art_source text not null default 'local' check (art_source in ('local', 'storage')),
  art_path text,
  is_published boolean not null default false,
  availability text not null default 'preview' check (availability in ('preview', 'available', 'unavailable')),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint playblox_products_category_kind_fk foreign key (category_id, kind)
    references public.playblox_catalog_categories(id, kind) on delete restrict on update restrict,
  constraint playblox_products_kind_valid check (
    (kind = 'game_item' and game_id is not null and robux_method_id is null and robux_amount is null)
    or (kind = 'robux' and game_id is null and robux_method_id is not null and robux_amount is not null)
  ),
  constraint playblox_products_art_valid check (
    art_path is null or (
      char_length(art_path) <= 512 and position('..' in art_path) = 0 and
      ((art_source = 'local' and art_path ~ '^/art/[A-Za-z0-9_-]+(/[A-Za-z0-9_.-]+)*$')
       or (art_source = 'storage' and art_path ~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_.-]+)*$'))
    )
  )
);

create table public.playblox_homepage_banners (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null check (char_length(btrim(description)) between 1 and 240),
  cta text not null check (char_length(btrim(cta)) between 1 and 50),
  target_type text not null check (target_type in ('game', 'robux')),
  game_id uuid references public.playblox_games(id) on delete restrict,
  art_source text not null default 'local' check (art_source in ('local', 'storage')),
  art_path text,
  background_color text not null default '#17376c' check (background_color ~ '^#[A-Fa-f0-9]{6}$'),
  is_published boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint playblox_banners_target_valid check (
    (target_type = 'game' and game_id is not null)
    or (target_type = 'robux' and game_id is null)
  ),
  constraint playblox_banners_schedule_valid check (starts_at is null or ends_at is null or starts_at < ends_at),
  constraint playblox_banners_art_valid check (
    art_path is null or (
      char_length(art_path) <= 512 and position('..' in art_path) = 0 and
      ((art_source = 'local' and art_path ~ '^/art/[A-Za-z0-9_-]+(/[A-Za-z0-9_.-]+)*$')
       or (art_source = 'storage' and art_path ~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_.-]+)*$'))
    )
  )
);

create table public.playblox_announcements (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  message text not null check (char_length(btrim(message)) between 1 and 120),
  is_published boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint playblox_announcements_schedule_valid check (starts_at is null or ends_at is null or starts_at < ends_at)
);

-- Indexes for public reads, stable ordering and FK lookups.
create unique index playblox_games_featured_rank_uidx on public.playblox_games(featured_rank) where featured_rank is not null;
create index playblox_games_public_sort_idx on public.playblox_games(is_published, sort_order, id);
create index playblox_categories_public_sort_idx on public.playblox_catalog_categories(is_published, sort_order, id);
create index playblox_methods_public_sort_idx on public.playblox_robux_methods(is_published, sort_order, id);
create index playblox_products_category_idx on public.playblox_products(category_id);
create index playblox_products_game_sort_idx on public.playblox_products(game_id, is_published, sort_order, id);
create index playblox_products_method_sort_idx on public.playblox_products(robux_method_id, is_published, robux_amount, id);
create unique index playblox_products_robux_package_uidx on public.playblox_products(robux_method_id, robux_amount) where kind = 'robux';
create index playblox_banners_game_idx on public.playblox_homepage_banners(game_id);
create index playblox_banners_public_sort_idx on public.playblox_homepage_banners(is_published, sort_order, id);
create index playblox_announcements_public_sort_idx on public.playblox_announcements(is_published, sort_order, id);

create trigger playblox_games_touch before update on public.playblox_games
  for each row execute function public.playblox_touch_updated_at();
create trigger playblox_categories_touch before update on public.playblox_catalog_categories
  for each row execute function public.playblox_touch_updated_at();
create trigger playblox_methods_touch before update on public.playblox_robux_methods
  for each row execute function public.playblox_touch_updated_at();
create trigger playblox_products_touch before update on public.playblox_products
  for each row execute function public.playblox_touch_updated_at();
create trigger playblox_banners_touch before update on public.playblox_homepage_banners
  for each row execute function public.playblox_touch_updated_at();
create trigger playblox_announcements_touch before update on public.playblox_announcements
  for each row execute function public.playblox_touch_updated_at();

-- Supabase may grant default writes on new public tables. Explicitly revoke
-- all public-client grants, then grant SELECT only. No write policies exist.
revoke all privileges on table
  public.playblox_games, public.playblox_catalog_categories, public.playblox_robux_methods,
  public.playblox_products, public.playblox_homepage_banners, public.playblox_announcements
  from public, anon, authenticated;
grant select on table
  public.playblox_games, public.playblox_catalog_categories, public.playblox_robux_methods,
  public.playblox_products, public.playblox_homepage_banners, public.playblox_announcements
  to anon, authenticated;

revoke all on function public.playblox_touch_updated_at() from public, anon, authenticated;
-- Reserve service_role/owner privileges for explicitly authorized backend
-- operations in later versions. No elevated credential is used by V1.2A.

alter table public.playblox_games enable row level security;
alter table public.playblox_catalog_categories enable row level security;
alter table public.playblox_robux_methods enable row level security;
alter table public.playblox_products enable row level security;
alter table public.playblox_homepage_banners enable row level security;
alter table public.playblox_announcements enable row level security;

create policy playblox_games_public_read on public.playblox_games
  for select to anon, authenticated using (is_published);
create policy playblox_categories_public_read on public.playblox_catalog_categories
  for select to anon, authenticated using (is_published);
create policy playblox_methods_public_read on public.playblox_robux_methods
  for select to anon, authenticated using (is_published);

create policy playblox_products_public_read on public.playblox_products
  for select to anon, authenticated
  using (
    is_published
    and exists (
      select 1 from public.playblox_catalog_categories c
      where c.id = playblox_products.category_id and c.kind = playblox_products.kind and c.is_published
    )
    and (
      (kind = 'game_item' and exists (
        select 1 from public.playblox_games g where g.id = playblox_products.game_id and g.is_published
      ))
      or (kind = 'robux' and exists (
        select 1 from public.playblox_robux_methods m where m.id = playblox_products.robux_method_id and m.is_published
      ))
    )
  );

create policy playblox_banners_public_read on public.playblox_homepage_banners
  for select to anon, authenticated
  using (
    is_published
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
    and (
      (target_type = 'game' and exists (
        select 1 from public.playblox_games g where g.id = playblox_homepage_banners.game_id and g.is_published
      ))
      or (target_type = 'robux' and exists (
        select 1 from public.playblox_products p where p.kind = 'robux' and p.is_published
      ))
    )
  );

create policy playblox_announcements_public_read on public.playblox_announcements
  for select to anon, authenticated
  using (is_published and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));

-- No INSERT statements, no seed, no order/payment/account tables, no bucket.
commit;
