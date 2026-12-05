-- Read-only checks for 0047. Every ok must be true.
select 'content_plan_items exists', to_regclass('public.content_plan_items') is not null;
select 'RLS enabled', (select relrowsecurity from pg_class where oid = 'public.content_plan_items'::regclass);
select 'four owner-only policies', (select count(*) from pg_policies where schemaname = 'public' and tablename = 'content_plan_items') = 4;
select 'clients can read but not write', has_table_privilege('authenticated', 'public.content_plan_items', 'select')
  and not has_table_privilege('authenticated', 'public.content_plan_items', 'insert')
  and not has_table_privilege('authenticated', 'public.content_plan_items', 'update')
  and not has_table_privilege('authenticated', 'public.content_plan_items', 'delete');
select 'anon has nothing', not has_table_privilege('anon', 'public.content_plan_items', 'select');
select 'closure trigger exists', exists (select 1 from pg_trigger where tgname = 'content_plan_purge_on_close' and not tgisinternal);
select 'owner/limit trigger exists', exists (select 1 from pg_trigger where tgname = 'content_plan_items_check' and not tgisinternal);
