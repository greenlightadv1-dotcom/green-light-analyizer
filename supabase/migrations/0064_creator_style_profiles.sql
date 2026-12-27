-- ===========================================================================
-- 0064 — Creator content style profile (owner-requested, 2026-12-27).
--
-- WHAT
--   The creator's own description of how they make content (tone, audience,
--   language and dialect, content types, topics, what they never do, posting
--   times, title style, signature bits, sponsor fit, notes), CLAUDE.md §47.
--   Written by the creator on the site, or by Claude for them through the
--   connector's save_my_style tool when they ask it to. Green Light's own AI
--   (Content Plan, daily idea, reply drafts) reads it next to channel data.
--
--   Each save is a new row; the newest row is the current profile and the
--   server keeps the last 5 (lib/style/server.ts). Delete removes them all.
--
--   Content and style only: the server drops anything that reads as health,
--   money, family or private life, or beliefs before it is written, and masks
--   contact details (lib/style/profile.ts). The 16 KB cap stops abuse.
--
-- ACCESS
--   Service role only (RLS on, no policy, no grants to anon/authenticated).
--   The creator reads and edits it through the server.
--
-- ACCOUNT CLOSURE
--   As 0047 and 0063: a trigger deletes the rows when the profile is closed.
--
-- PREREQUISITES 0001 (profiles), 0044 (banned_reason = 'account_closed').
-- IDEMPOTENT. NOT APPLIED until the owner says yes.
--
-- ROLLBACK (deletes every saved style; ask first):
--   drop trigger if exists creator_style_purge_on_close on public.profiles;
--   drop function if exists private.purge_creator_style_on_close();
--   drop table if exists public.creator_style_profiles;
--   drop function if exists private.check_creator_style();
-- ===========================================================================

create table if not exists public.creator_style_profiles (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  source text not null check (source in ('claude', 'manual')),
  style jsonb not null check (jsonb_typeof(style) = 'object' and octet_length(style::text) <= 16384),
  created_at timestamptz not null default now()
);

create index if not exists creator_style_profiles_user_idx on public.creator_style_profiles (user_id, created_at desc);

-- Creators only.
create or replace function private.check_creator_style()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = new.user_id and p.role = 'creator') then
    raise exception 'creator_style:not_creator';
  end if;
  return new;
end;
$$;
revoke all on function private.check_creator_style() from public, anon, authenticated;

drop trigger if exists creator_style_profiles_check on public.creator_style_profiles;
create trigger creator_style_profiles_check
  before insert on public.creator_style_profiles
  for each row execute function private.check_creator_style();

alter table public.creator_style_profiles enable row level security;
revoke all on public.creator_style_profiles from public, anon, authenticated;
revoke all on public.creator_style_profiles from service_role;
grant select, insert, delete on public.creator_style_profiles to service_role;

create or replace function private.purge_creator_style_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.creator_style_profiles where user_id = new.id;
  return new;
end;
$$;
revoke all on function private.purge_creator_style_on_close() from public, anon, authenticated;

drop trigger if exists creator_style_purge_on_close on public.profiles;
create trigger creator_style_purge_on_close
  after update of banned_reason on public.profiles
  for each row
  when (new.banned_reason = 'account_closed' and old.banned_reason is distinct from 'account_closed')
  execute function private.purge_creator_style_on_close();

comment on table public.creator_style_profiles is
  'Creator content style profile (0064): how the creator makes content, written by them or by Claude for them. Newest row is current; last 5 kept. Content and style only. Service role only. Deleted when the account is closed.';
