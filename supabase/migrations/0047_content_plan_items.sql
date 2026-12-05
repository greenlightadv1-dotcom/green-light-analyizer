-- ===========================================================================
-- 0047: Content Plan items (calendar + idea prep room)
-- ===========================================================================
--
-- WHAT
--   content_plan_items: one planned video per row (several per day allowed):
--   a title, a 1-2 line idea, the first-15-seconds hook, ordered scenes, the
--   full script and a written thumbnail brief, with a status and where it came
--   from (AI or typed by hand). Additive only: no existing table is changed.
--
-- WHO
--   Owner only. A creator reads only their own rows. Every write goes through
--   the server (service role, scoped to the session's own id) so the
--   subscription lock and the rate limits cannot be bypassed from a browser,
--   the same rule as 0022 / 0029. RLS still carries a policy per operation, so
--   a future grant could not widen access beyond the owner.
--
-- YOUTUBE API DATA
--   Nothing here is YouTube API data: no video title, tag, statistic or
--   thumbnail is stored. The columns hold the creator's own text and the plan
--   the AI wrote for them. news_refs holds public headline text and a source
--   name, never a link.
--
-- ACCOUNT CLOSURE
--   close_account() anonymises the profile instead of deleting it, so an
--   ON DELETE CASCADE would never fire. A trigger on the profile deletes the
--   creator's plan items the moment it is marked closed, in the same
--   transaction.
--
-- PREREQUISITES 0001 (profiles, media_kits), 0044 (banned_reason = 'account_closed').
-- IDEMPOTENT. NOT APPLIED until the owner's migration step.
--
-- ROLLBACK (deletes every plan item; ask first):
--   drop trigger if exists content_plan_purge_on_close on public.profiles;
--   drop function if exists private.purge_content_plan_on_close();
--   drop table if exists public.content_plan_items;
--   drop function if exists private.check_content_plan_item();
-- ===========================================================================

create table if not exists public.content_plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  media_kit_id uuid references public.media_kits (id) on delete set null,
  plan_date date not null,
  status text not null default 'idea' check (status in ('idea', 'drafting', 'ready', 'published')),
  source text not null default 'manual' check (source in ('ai', 'manual')),
  title text not null default '' check (char_length(title) <= 160),
  idea text not null default '' check (char_length(idea) <= 1000),
  hook text not null default '' check (char_length(hook) <= 2000),
  scenes jsonb not null default '[]'::jsonb check (jsonb_typeof(scenes) = 'array' and jsonb_array_length(scenes) <= 30),
  script text not null default '' check (char_length(script) <= 20000),
  thumbnail_brief text not null default '' check (char_length(thumbnail_brief) <= 3000),
  news_refs jsonb not null default '[]'::jsonb check (jsonb_typeof(news_refs) = 'array' and jsonb_array_length(news_refs) <= 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists content_plan_items_user_date_idx on public.content_plan_items (user_id, plan_date);
create index if not exists content_plan_items_user_updated_idx on public.content_plan_items (user_id, updated_at desc);

create or replace function private.check_content_plan_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.profiles p where p.id = new.user_id and p.role = 'creator') then
      raise exception 'content_plan:not_creator';
    end if;
    if (select count(*) from public.content_plan_items i where i.user_id = new.user_id) >= 400 then
      raise exception 'content_plan:too_many';
    end if;
    if new.media_kit_id is not null and not exists (
      select 1 from public.media_kits k where k.id = new.media_kit_id and k.creator_id = new.user_id
    ) then
      raise exception 'content_plan:media_kit';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id then
      raise exception 'content_plan:owner_immutable';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke all on function private.check_content_plan_item() from public, anon, authenticated;

drop trigger if exists content_plan_items_check on public.content_plan_items;
create trigger content_plan_items_check
  before insert or update on public.content_plan_items
  for each row execute function private.check_content_plan_item();

alter table public.content_plan_items enable row level security;

-- A policy per operation, all owner-only.
drop policy if exists content_plan_items_select on public.content_plan_items;
create policy content_plan_items_select on public.content_plan_items for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists content_plan_items_insert on public.content_plan_items;
create policy content_plan_items_insert on public.content_plan_items for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists content_plan_items_update on public.content_plan_items;
create policy content_plan_items_update on public.content_plan_items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists content_plan_items_delete on public.content_plan_items;
create policy content_plan_items_delete on public.content_plan_items for delete to authenticated
  using (user_id = (select auth.uid()));

-- Grants: the browser may read its own rows and nothing else. Writes are the
-- server's, so the subscription lock and rate limits apply to every one.
revoke all on public.content_plan_items from anon, authenticated;
grant select on public.content_plan_items to authenticated;
revoke all on public.content_plan_items from service_role;
grant select, insert, update, delete on public.content_plan_items to service_role;

-- Account closure: delete the plan the moment the profile is marked closed.
create or replace function private.purge_content_plan_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.content_plan_items where user_id = new.id;
  return new;
end;
$$;
revoke all on function private.purge_content_plan_on_close() from public, anon, authenticated;

drop trigger if exists content_plan_purge_on_close on public.profiles;
create trigger content_plan_purge_on_close
  after update of banned_reason on public.profiles
  for each row
  when (new.banned_reason = 'account_closed' and old.banned_reason is distinct from 'account_closed')
  execute function private.purge_content_plan_on_close();

comment on table public.content_plan_items is
  'Creator content plan items (0047): calendar entries with idea, hook, scenes, script and a written thumbnail brief. Owner-only reads; server-only writes. Holds no YouTube API data. Deleted when the account is closed.';
