-- Read-only checks for 0063 (Claude connector sign-ins).
select 'table exists', to_regclass('public.mcp_oauth_grants') is not null;
select 'rls on', (select relrowsecurity from pg_class where oid = 'public.mcp_oauth_grants'::regclass);
select 'anon has no access', not has_table_privilege('anon', 'public.mcp_oauth_grants', 'select');
select 'authenticated has no access', not has_table_privilege('authenticated', 'public.mcp_oauth_grants', 'select') and not has_table_privilege('authenticated', 'public.mcp_oauth_grants', 'insert');
select 'service role can write', has_table_privilege('service_role', 'public.mcp_oauth_grants', 'insert') and has_table_privilege('service_role', 'public.mcp_oauth_grants', 'update');
select 'closure trigger exists', exists (select 1 from pg_trigger where tgname = 'mcp_oauth_grants_purge_on_close');
