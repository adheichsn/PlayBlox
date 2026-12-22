-- PLAYBLOX V1.2A — run in SQL Editor as owner after installing the migration.
-- Read-only: reports owner counts (including drafts), RLS, exact policy shape
-- and read-only permissions for both app roles.
-- Fresh DB expectation: 6 rows, every business_rows = 0, security_ok = true.
with expected(table_name) as (values
  ('playblox_games'), ('playblox_catalog_categories'), ('playblox_robux_methods'),
  ('playblox_products'), ('playblox_homepage_banners'), ('playblox_announcements')
), business_counts(table_name, business_rows) as (
  select 'playblox_games', count(*) from public.playblox_games
  union all select 'playblox_catalog_categories', count(*) from public.playblox_catalog_categories
  union all select 'playblox_robux_methods', count(*) from public.playblox_robux_methods
  union all select 'playblox_products', count(*) from public.playblox_products
  union all select 'playblox_homepage_banners', count(*) from public.playblox_homepage_banners
  union all select 'playblox_announcements', count(*) from public.playblox_announcements
), audit as (
  select e.table_name, b.business_rows, cls.relrowsecurity as rls_enabled,
    has_table_privilege('anon', cls.oid, 'SELECT') and
      has_table_privilege('authenticated', cls.oid, 'SELECT') as public_can_select,
    not exists (
      select 1
      from unnest(array['anon','authenticated']) as role_name(role)
      cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) as permission_name(permission)
      where has_table_privilege(role_name.role, cls.oid, permission_name.permission)
    ) as public_read_only,
    (select count(*) = 1 and coalesce(bool_and(pol.cmd = 'SELECT'
      and 'anon' = any(pol.roles) and 'authenticated' = any(pol.roles)), false)
     from pg_policies pol where pol.schemaname = 'public' and pol.tablename = e.table_name) as read_policy_ok
  from expected e
  join business_counts b using (table_name)
  left join pg_namespace n on n.nspname = 'public'
  left join pg_class cls on cls.relnamespace = n.oid and cls.relname = e.table_name and cls.relkind = 'r'
)
select *, (business_rows = 0) as empty_on_initial_setup,
  (rls_enabled and public_can_select and public_read_only and read_policy_ok) as security_ok
from audit order by table_name;
