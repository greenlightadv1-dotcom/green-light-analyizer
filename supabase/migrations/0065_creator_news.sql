-- ===========================================================================
-- 0065 — News for every niche, matched to each creator (owner-requested,
-- 2026-12-28). CLAUDE.md §51.
--
-- WHAT
--   * news_items.publisher: the outlet's domain for a GDELT headline
--     (lib/news/gdelt.ts). Official feeds leave it null.
--   * creator_news_interests: the creator's own choice of niches and games
--     for news (taxonomy ids, 0033), set in Settings. With no row, the server
--     detects them from the creator's profile and YouTube channel profile.
--   * creator_news_suggestions: one row per headline offered to a creator,
--     with the script G wrote for it and the creator's answer
--     (pending | accepted | declined). A headline offered once is never
--     offered again (unique per creator and link), so a declined one never
--     comes back. Accepting adds a Content Plan item (0047) and keeps its id.
--     The headline, link and publisher are copied here because news_items
--     rows are deleted after 60 days.
--
-- ACCESS
--   Both new tables: service role only (RLS on, no policy, no grants to
--   anon/authenticated). The creator reads and answers through the server,
--   always scoped to the session's own profile id.
--
-- ACCOUNT CLOSURE
--   As 0047, 0063 and 0064: a trigger deletes the rows when the profile is
--   closed.
--
-- PREREQUISITES 0001 (profiles), 0037 (news_items), 0044, 0047.
-- IDEMPOTENT. NOT APPLIED until the owner says yes.
--
-- ROLLBACK (deletes every interest and suggestion; ask first):
--   drop trigger if exists creator_news_purge_on_close on public.profiles;
--   drop function if exists private.purge_creator_news_on_close();
--   drop table if exists public.creator_news_suggestions;
--   drop table if exists public.creator_news_interests;
--   drop function if exists private.check_creator_news();
--   alter table public.news_items drop column if exists publisher;
-- ===========================================================================

alter table public.news_items
  add column if not exists publisher text check (publisher is null or char_length(publisher) between 1 and 120);

create table if not exists public.creator_news_interests (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  terms text[] not null default '{}' check (cardinality(terms) <= 12),
  updated_at timestamptz not null default now()
);

create table if not exists public.creator_news_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  news_item_id bigint references public.news_items (id) on delete set null,
  headline text not null check (char_length(headline) between 1 and 300),
  url text not null check (url ~ '^https://' and char_length(url) <= 1000),
  publisher text check (publisher is null or char_length(publisher) <= 120),
  published_at timestamptz,
  term text check (term is null or char_length(term) <= 60),
  title text not null default '' check (char_length(title) <= 160),
  idea text not null default '' check (char_length(idea) <= 1000),
  hook text not null default '' check (char_length(hook) <= 2000),
  script text not null default '' check (char_length(script) <= 20000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  plan_item_id uuid references public.content_plan_items (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (user_id, url)
);

create index if not exists creator_news_suggestions_user_idx on public.creator_news_suggestions (user_id, created_at desc);

-- Creators only.
create or replace function private.check_creator_news()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = new.user_id and p.role = 'creator') then
    raise exception 'creator_news:not_creator';
  end if;
  return new;
end;
$$;
revoke all on function private.check_creator_news() from public, anon, authenticated;

drop trigger if exists creator_news_interests_check on public.creator_news_interests;
create trigger creator_news_interests_check
  before insert or update on public.creator_news_interests
  for each row execute function private.check_creator_news();

drop trigger if exists creator_news_suggestions_check on public.creator_news_suggestions;
create trigger creator_news_suggestions_check
  before insert on public.creator_news_suggestions
  for each row execute function private.check_creator_news();

alter table public.creator_news_interests enable row level security;
alter table public.creator_news_suggestions enable row level security;
revoke all on public.creator_news_interests from public, anon, authenticated;
revoke all on public.creator_news_suggestions from public, anon, authenticated;
revoke all on public.creator_news_interests from service_role;
revoke all on public.creator_news_suggestions from service_role;
grant select, insert, update, delete on public.creator_news_interests to service_role;
grant select, insert, update, delete on public.creator_news_suggestions to service_role;

create or replace function private.purge_creator_news_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.creator_news_suggestions where user_id = new.id;
  delete from public.creator_news_interests where user_id = new.id;
  return new;
end;
$$;
revoke all on function private.purge_creator_news_on_close() from public, anon, authenticated;

drop trigger if exists creator_news_purge_on_close on public.profiles;
create trigger creator_news_purge_on_close
  after update of banned_reason on public.profiles
  for each row
  when (new.banned_reason = 'account_closed' and old.banned_reason is distinct from 'account_closed')
  execute function private.purge_creator_news_on_close();

comment on table public.creator_news_interests is
  'Niches and games a creator wants news for (0065), taxonomy ids. Service role only. Deleted when the account is closed.';
comment on table public.creator_news_suggestions is
  'Headlines offered to a creator with the script G wrote, and the answer (0065). Offered once per link. Service role only. Deleted when the account is closed.';
