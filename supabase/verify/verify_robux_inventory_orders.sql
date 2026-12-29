-- Read-only structural check. All columns should be true.
with rpc as (
 select unnest(array[
  'public.playblox_create_robux_test_order(uuid,text,uuid,integer)',
  'public.playblox_transition_robux_test_order(uuid,integer,text)',
  'public.playblox_sweep_robux_test_orders()',
  'public.playblox_set_robux_low_stock_threshold(integer)',
  'public.playblox_robux_test_order_snapshot(text,text,integer)'
 ]) as signature
), tabs as (
 select unnest(array['playblox_private.robux_test_orders','playblox_private.robux_test_order_events']) as name
)
select
 not has_schema_privilege('anon','playblox_private','USAGE') and not has_schema_privilege('authenticated','playblox_private','USAGE') as private_schema_ok,
 (select bool_and(not has_function_privilege('anon',signature,'EXECUTE')) from rpc) as anon_rpc_denied,
 (select bool_and(has_function_privilege('authenticated',signature,'EXECUTE')) from rpc) as authenticated_rpc_grants_ok,
 (select bool_and(not has_table_privilege('anon',name,'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated',name,'SELECT,INSERT,UPDATE,DELETE')) from tabs) as private_grants_ok,
 (select count(*)=2 and bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='playblox_private' and c.relname in ('robux_test_orders','robux_test_order_events')) as private_rls_ok,
 (select count(*)=5 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('playblox_create_robux_test_order','playblox_transition_robux_test_order','playblox_sweep_robux_test_orders','playblox_set_robux_low_stock_threshold','playblox_robux_test_order_snapshot') and p.prosecdef and 'search_path=""'=any(p.proconfig)) as hardened_rpc_ok,
 not has_function_privilege('authenticated','playblox_private.robux_lock_inventory()','EXECUTE') and not has_function_privilege('authenticated','playblox_private.robux_expire_test_orders(timestamptz)','EXECUTE') and not has_function_privilege('authenticated','playblox_private.robux_reserved_at(timestamptz)','EXECUTE') as internal_helpers_denied,
 has_function_privilege('anon','public.playblox_robux_public_status()','EXECUTE') and not has_function_privilege('anon','public.playblox_adjust_robux_stock(integer,text)','EXECUTE') as old_rpc_boundary_ok,
 exists(select 1 from information_schema.columns where table_schema='playblox_private' and table_name='robux_preview_state' and column_name='low_stock_threshold') as threshold_exists,
 not exists(select 1 from playblox_private.robux_test_orders where mode<>'simulation' or customer_user_id is not null or recipient_user_id is not null) as simulation_only_ok,
 coalesce((select stock from playblox_private.robux_preview_state where singleton),0) >= playblox_private.robux_reserved_at(statement_timestamp()) as reservation_invariant_ok;
