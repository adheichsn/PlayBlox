-- Read-only structural audit after V1.3D.1.
select
 not has_schema_privilege('anon','playblox_private','USAGE') and not has_schema_privilege('authenticated','playblox_private','USAGE') as private_schema_ok,
 has_function_privilege('anon','public.playblox_robux_public_status()','EXECUTE') as public_status_ok,
 not has_function_privilege('anon','public.playblox_adjust_robux_stock(integer,text)','EXECUTE') and not has_function_privilege('anon','public.playblox_set_robux_maintenance(boolean)','EXECUTE') and not has_function_privilege('anon','public.playblox_robux_admin_stock()','EXECUTE') as anon_mutation_denied,
 has_function_privilege('authenticated','public.playblox_adjust_robux_stock(integer,text)','EXECUTE') and has_function_privilege('authenticated','public.playblox_robux_admin_stock()','EXECUTE') as owner_rpc_granted,
 (select count(*)=2 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='playblox_private' and c.relname in ('robux_preview_state','robux_stock_journal') and c.relrowsecurity) as private_rls_ok,
 (select count(*)=2 from pg_policies where schemaname='public' and tablename='playblox_robux_methods' and policyname in ('owner_robux_method_insert_guard','owner_robux_method_update_guard') and permissive='RESTRICTIVE') as method_guards_ok,
 (select count(*)=2 from pg_policies where schemaname='public' and tablename='playblox_products' and policyname in ('owner_product_insert_guard','owner_product_update_guard') and with_check like '%preview%' and permissive='RESTRICTIVE') as package_preview_guards_ok;
