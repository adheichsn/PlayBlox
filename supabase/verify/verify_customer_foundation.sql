-- Read-only structure and privilege checks; no customer/contact data returned.
select
  not has_schema_privilege('anon','playblox_private','USAGE')
    and not has_schema_privilege('authenticated','playblox_private','USAGE') as private_schema_ok,
  (select relrowsecurity from pg_class where oid='playblox_private.customer_profiles'::regclass) as profile_rls_ok,
  not has_table_privilege('anon','playblox_private.customer_profiles','SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege('authenticated','playblox_private.customer_profiles','SELECT,INSERT,UPDATE,DELETE') as direct_profile_access_denied,
  not has_function_privilege('anon','public.playblox_customer_profile()','EXECUTE')
    and not has_function_privilege('anon','public.playblox_save_customer_contact(text)','EXECUTE') as anon_rpc_denied,
  has_function_privilege('authenticated','public.playblox_customer_profile()','EXECUTE')
    and has_function_privilege('authenticated','public.playblox_save_customer_contact(text)','EXECUTE') as customer_rpc_grants_ok,
  not has_function_privilege('anon','playblox_private.require_customer()','EXECUTE')
    and not has_function_privilege('authenticated','playblox_private.require_customer()','EXECUTE') as internal_helper_denied,
  (select count(*)=3 from pg_proc p where p.oid in ('public.playblox_customer_profile()'::regprocedure,'public.playblox_save_customer_contact(text)'::regprocedure,'playblox_private.require_customer()'::regprocedure) and p.prosecdef and 'search_path=""'=any(p.proconfig)) as hardened_functions_ok,
  (select count(*)=1 from playblox_private.admin_owner) as single_owner_ok,
  not exists(select 1 from playblox_private.customer_profiles p join playblox_private.admin_owner o on o.user_id=p.user_id) as owner_not_customer_ok;
