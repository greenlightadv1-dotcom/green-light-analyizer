-- 0048 — role helpers now require a vetted, active, not-banned account.
--
-- Security audit finding: private.is_company() and private.is_creator() tested
-- profiles.role alone, so a pending_verification applicant (Get Started hands
-- out a real session) could read media_kits, creator_directory() and published
-- briefs straight through PostgREST. The app-layer confinement
-- (requireProfile / loadApiSession) does not apply there.
--
-- NOT APPLIED anywhere. Apply to a throwaway stack first and run
-- supabase/tests (company_access_test.sql, company_permissions_test.sql).

create or replace function private.is_company()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'company'
      and p.account_status = 'active'
      and p.banned_at is null
  );
$$;

create or replace function private.is_creator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'creator'
      and p.account_status = 'active'
      and p.banned_at is null
  );
$$;

revoke all on function private.is_company() from public;
revoke all on function private.is_creator() from public;
grant execute on function private.is_company() to authenticated, service_role;
grant execute on function private.is_creator() to authenticated, service_role;

-- creator_directory() tests the caller's role itself (0034), not through the
-- helpers above, so give it the same vetted-caller condition. The current
-- definition is read back and patched so the rest of its body stays exactly as
-- 0034 left it; a re-run finds nothing left to replace.
do $patch$
declare d text;
begin
  select pg_get_functiondef('public.creator_directory()'::regprocedure) into d;
  if d like '%caller.role in (''company'', ''admin'')%' and d not like '%caller.account_status%' then
    d := replace(d, 'caller.role in (''company'', ''admin'')',
      'caller.role in (''company'', ''admin'') and caller.account_status = ''active'' and caller.banned_at is null');
    execute d;
  end if;
end
$patch$;
