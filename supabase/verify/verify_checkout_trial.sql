-- Read-only audit. Run immediately after migration, before opening session.
select
 (select relrowsecurity from pg_class where oid='playblox_private.checkout_trials'::regclass) as drafts_rls,
 (select relrowsecurity from pg_class where oid='playblox_private.checkout_trial_gate'::regclass) as gate_rls,
 not has_schema_privilege('anon','playblox_private','USAGE') and not has_schema_privilege('authenticated','playblox_private','USAGE') as private_schema,
 not has_table_privilege('anon','playblox_private.checkout_trials','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('authenticated','playblox_private.checkout_trials','SELECT,INSERT,UPDATE,DELETE') as drafts_private,
 not has_table_privilege('anon','playblox_private.checkout_trial_gate','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('authenticated','playblox_private.checkout_trial_gate','SELECT,INSERT,UPDATE,DELETE') as gate_private,
 has_function_privilege('anon','public.playblox_checkout_create(jsonb,text,text,text,text,text)','EXECUTE')
 and has_function_privilege('anon','public.playblox_checkout_track(text,text)','EXECUTE') as guest_rpc,
 not has_function_privilege('anon','public.playblox_checkout_history()','EXECUTE')
 and not has_function_privilege('anon','public.playblox_checkout_owner()','EXECUTE')
 and not has_function_privilege('anon','public.playblox_checkout_gate(text)','EXECUTE')
 and not has_function_privilege('anon','public.playblox_checkout_purge()','EXECUTE') as anon_owner_blocked,
 not exists(select 1 from playblox_private.checkout_trial_gate) as initial_gate_closed,
 not exists(select 1 from playblox_private.checkout_trials) as initial_drafts_empty;
