-- ===========================================================================
-- 0063 — Claude connector sign-ins (owner-requested, 2026-12-27).
--
-- WHAT
--   Green Light can be added to Claude as a connector (a remote MCP server at
--   /mcp, CLAUDE.md §44). A person adds it in Claude, signs in with their own
--   Green Light account and presses Allow; Claude then reads that person's
--   own data through read-only tools. This table is the record of each Allow:
--   one row per connection (a "grant").
--
--   It holds:
--   - the one-time sign-in code (a SHA-256 hash only, single use, 10 minutes)
--     and its PKCE challenge;
--   - the current refresh token (a SHA-256 hash only) and the one before it,
--     so a refresh token that is used twice revokes the whole connection
--     (OAuth 2.1 refresh-token rotation with reuse detection);
--   - which Claude client asked (its registered name and redirect address),
--     for the person's Settings list and for the consent check.
--
--   No access token is stored: access tokens are short-lived signed tokens
--   that name the grant, and every call checks the grant is still live. No
--   tool output, conversation or offer text is stored here.
--
-- ACCESS
--   Service role only. RLS on with no policy; anon and authenticated hold no
--   grant at all, so nobody can read a hash or a client from the browser.
--   Settings lists a person's own connections through the server.
--
-- ACCOUNT CLOSURE
--   close_account() anonymises the profile rather than deleting it (0044), so
--   ON DELETE CASCADE would never fire. As in 0047, a trigger deletes the
--   person's grants the moment the profile is marked closed.
--
-- PREREQUISITES 0001 (profiles), 0044 (banned_reason = 'account_closed').
-- IDEMPOTENT. NOT APPLIED until the owner says yes.
--
-- ROLLBACK (disconnects every Claude connection; ask first):
--   drop trigger if exists mcp_oauth_grants_purge_on_close on public.profiles;
--   drop function if exists private.purge_mcp_grants_on_close();
--   drop table if exists public.mcp_oauth_grants;
-- ===========================================================================

create table if not exists public.mcp_oauth_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_id text not null check (char_length(client_id) between 1 and 4096),
  client_name text not null default '' check (char_length(client_name) <= 200),
  redirect_uri text not null check (char_length(redirect_uri) between 1 and 2000),
  scope text not null default 'read' check (char_length(scope) <= 200),
  resource text not null check (char_length(resource) <= 500),
  code_hash text unique check (code_hash is null or char_length(code_hash) = 64),
  code_challenge text check (code_challenge is null or char_length(code_challenge) between 43 and 128),
  code_expires_at timestamptz,
  code_used_at timestamptz,
  refresh_hash text unique check (refresh_hash is null or char_length(refresh_hash) = 64),
  previous_refresh_hash text check (previous_refresh_hash is null or char_length(previous_refresh_hash) = 64),
  refresh_expires_at timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create index if not exists mcp_oauth_grants_user_idx on public.mcp_oauth_grants (user_id, created_at desc);
create index if not exists mcp_oauth_grants_previous_refresh_idx on public.mcp_oauth_grants (previous_refresh_hash) where previous_refresh_hash is not null;

alter table public.mcp_oauth_grants enable row level security;
revoke all on public.mcp_oauth_grants from public, anon, authenticated;
revoke all on public.mcp_oauth_grants from service_role;
grant select, insert, update, delete on public.mcp_oauth_grants to service_role;

-- Account closure: remove every connection the moment the profile is closed.
create or replace function private.purge_mcp_grants_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.mcp_oauth_grants where user_id = new.id;
  return new;
end;
$$;
revoke all on function private.purge_mcp_grants_on_close() from public, anon, authenticated;

drop trigger if exists mcp_oauth_grants_purge_on_close on public.profiles;
create trigger mcp_oauth_grants_purge_on_close
  after update of banned_reason on public.profiles
  for each row
  when (new.banned_reason = 'account_closed' and old.banned_reason is distinct from 'account_closed')
  execute function private.purge_mcp_grants_on_close();

comment on table public.mcp_oauth_grants is
  'Claude connector sign-ins (0063): one row per Allow. Hashes of the one-time code and refresh token only; no access token, no tool output. Service role only. Deleted when the account is closed.';
