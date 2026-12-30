-- Read-only audit, run before first simulation.
select
 (select relrowsecurity from pg_class where oid='playblox_private.payment_sandbox'::regclass) as payment_rls,
 (select relrowsecurity from pg_class where oid='playblox_private.payment_sandbox_events'::regclass) as event_rls,
 not has_table_privilege('anon','playblox_private.payment_sandbox','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('authenticated','playblox_private.payment_sandbox','SELECT,INSERT,UPDATE,DELETE') as payment_private,
 not has_table_privilege('anon','playblox_private.payment_sandbox_events','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('authenticated','playblox_private.payment_sandbox_events','SELECT,INSERT,UPDATE,DELETE') as event_private,
 has_function_privilege('anon','public.playblox_payment_sandbox_start(text,text)','EXECUTE')
 and has_function_privilege('authenticated','public.playblox_payment_sandbox_start(text,text)','EXECUTE') as start_rpc,
 not has_function_privilege('anon','public.playblox_payment_sandbox_event(uuid,uuid,bigint,text,text)','EXECUTE')
 and not has_function_privilege('anon','public.playblox_payment_sandbox_owner()','EXECUTE') as anon_event_denied,
 has_function_privilege('authenticated','public.playblox_payment_sandbox_event(uuid,uuid,bigint,text,text)','EXECUTE')
 and has_function_privilege('authenticated','public.playblox_payment_sandbox_owner()','EXECUTE') as owner_rpc_available,
 not exists(select 1 from playblox_private.payment_sandbox) as initial_payment_empty,
 not exists(select 1 from playblox_private.payment_sandbox_events) as initial_event_empty;
