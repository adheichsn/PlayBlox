-- Run as project owner after V1.3A migration and owner provisioning.
select
  (select count(*) from playblox_private.admin_owner) as owner_count,
  (select relrowsecurity from pg_class where oid = 'playblox_private.admin_owner'::regclass) as owner_rls,
  not has_schema_privilege('anon', 'playblox_private', 'USAGE')
    and not has_schema_privilege('authenticated', 'playblox_private', 'USAGE') as owner_schema_private,
  not has_function_privilege('anon','public.playblox_is_admin()','EXECUTE')
    and not has_function_privilege('anon','public.playblox_admin_overview()','EXECUTE') as anon_rpc_blocked,
  has_function_privilege('authenticated','public.playblox_is_admin()','EXECUTE')
    and has_function_privilege('authenticated','public.playblox_admin_overview()','EXECUTE') as auth_rpc_enabled,
  (select count(*) = 2 and bool_and(p.prosecdef and 'search_path=""' = any(p.proconfig))
    from pg_proc p where p.oid in ('public.playblox_is_admin()'::regprocedure, 'public.playblox_admin_overview()'::regprocedure)) as secure_rpc;
