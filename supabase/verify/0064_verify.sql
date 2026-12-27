-- Read-only checks for 0064 (creator style profile).
select 'table exists', to_regclass('public.creator_style_profiles') is not null;
select 'rls on', (select relrowsecurity from pg_class where oid = 'public.creator_style_profiles'::regclass);
select 'anon and authenticated have no access', not has_table_privilege('anon', 'public.creator_style_profiles', 'select') and not has_table_privilege('authenticated', 'public.creator_style_profiles', 'select');
select 'service role can insert and delete', has_table_privilege('service_role', 'public.creator_style_profiles', 'insert') and has_table_privilege('service_role', 'public.creator_style_profiles', 'delete');
select 'triggers exist', (select count(*) from pg_trigger where tgname in ('creator_style_profiles_check', 'creator_style_purge_on_close')) = 2;
