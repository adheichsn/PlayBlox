-- PLAYBLOX V1.3A | Single-owner administration foundation.
-- Apply once, as database owner. No user, seed, catalog, or storage changes.
begin;

create schema playblox_private;
revoke all on schema playblox_private from public, anon, authenticated;

create table playblox_private.admin_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table playblox_private.admin_owner enable row level security;
revoke all on table playblox_private.admin_owner from public, anon, authenticated;

create function public.playblox_is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from playblox_private.admin_owner o where o.user_id = auth.uid()
  );
$$;
revoke all on function public.playblox_is_admin() from public, anon, authenticated;
grant execute on function public.playblox_is_admin() to authenticated;

-- The sole read-only aggregate allowed to an authenticated, provisioned owner.
-- "published" counts flags, not current storefront eligibility (parent/schedule).
create function public.playblox_admin_overview()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.playblox_is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  return (
    select jsonb_object_agg(kind, jsonb_build_object('total', total, 'published', published))
    from (
      select 'games' as kind, count(*) as total, count(*) filter (where is_published) as published from public.playblox_games
      union all select 'categories', count(*), count(*) filter (where is_published) from public.playblox_catalog_categories
      union all select 'methods', count(*), count(*) filter (where is_published) from public.playblox_robux_methods
      union all select 'gameItems', count(*), count(*) filter (where is_published) from public.playblox_products where kind = 'game_item'
      union all select 'robuxPackages', count(*), count(*) filter (where is_published) from public.playblox_products where kind = 'robux'
      union all select 'banners', count(*), count(*) filter (where is_published) from public.playblox_homepage_banners
      union all select 'announcements', count(*), count(*) filter (where is_published) from public.playblox_announcements
    ) counts
  );
end;
$$;
revoke all on function public.playblox_admin_overview() from public, anon, authenticated;
grant execute on function public.playblox_admin_overview() to authenticated;
commit;
