-- ===========================================================================
-- 0067 — G room (owner-requested, 2026-12-28). CLAUDE.md §50.
--
-- WHAT
--   1. video_daily_views: how many views each of the creator's recent videos
--      had by the end of each of its first 28 days (day 0 = the day it went
--      up). It draws "your last video against your usual range".
--        * YouTube: read from the YouTube Analytics API (yt-analytics.readonly,
--          already granted), with that day's average percentage viewed.
--        * TikTok / Twitch: a daily snapshot of each video's view count from
--          the creator's own connection, so the range fills in over ~2 weeks.
--      kind (short / long / live) keeps Shorts and long videos in separate
--      ranges, since their views are not comparable.
--      Rows older than 60 days are deleted by the daily snapshot job.
--   2. g_room_lessons: the lesson of the week G picked for the creator, the
--      numbers that made G pick it, the creator's median views when it was
--      picked (to show later whether it helped), and whether they tried it in
--      their Content Plan.
--
-- ACCESS
--   Service role only (RLS on, no policy, no grants to anon/authenticated).
--   The creator reads both through the server.
--
-- DISCONNECT / ACCOUNT CLOSURE
--   Disconnecting a platform deletes that platform's video_daily_views rows
--   (server code). Closing the account deletes everything here (trigger).
--
-- PREREQUISITES 0001 (profiles), 0044 (banned_reason = 'account_closed'),
--   0047 (content_plan_items).
-- IDEMPOTENT. NOT APPLIED until the owner says yes.
--
-- ROLLBACK (deletes the stored curves and lessons; ask first):
--   drop trigger if exists g_room_purge_on_close on public.profiles;
--   drop function if exists private.purge_g_room_on_close();
--   drop table if exists public.g_room_lessons;
--   drop table if exists public.video_daily_views;
--   drop function if exists private.check_g_room_creator();
-- ===========================================================================

create table if not exists public.video_daily_views (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('youtube', 'tiktok', 'twitch')),
  video_id text not null check (char_length(video_id) between 1 and 64),
  published_at timestamptz not null,
  kind text check (kind is null or kind in ('short', 'long', 'live', 'other')),
  day_index smallint not null check (day_index between 0 and 27),
  views bigint not null check (views >= 0),
  avg_view_pct numeric(5, 2) check (avg_view_pct is null or (avg_view_pct >= 0 and avg_view_pct <= 100)),
  captured_at timestamptz not null default now(),
  unique (user_id, platform, video_id, day_index)
);

create index if not exists video_daily_views_user_idx on public.video_daily_views (user_id, platform, published_at desc);
create index if not exists video_daily_views_captured_idx on public.video_daily_views (captured_at);

create table if not exists public.g_room_lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('youtube', 'tiktok', 'twitch')),
  lesson_key text not null check (lesson_key ~ '^[a-z_]{2,40}$'),
  reason jsonb not null default '{}'::jsonb check (jsonb_typeof(reason) = 'object' and octet_length(reason::text) <= 2048),
  baseline_median bigint check (baseline_median is null or baseline_median >= 0),
  tried_at timestamptz,
  plan_item_id uuid references public.content_plan_items (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists g_room_lessons_user_idx on public.g_room_lessons (user_id, created_at desc);

-- Creators only.
create or replace function private.check_g_room_creator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = new.user_id and p.role = 'creator') then
    raise exception 'g_room:not_creator';
  end if;
  return new;
end;
$$;
revoke all on function private.check_g_room_creator() from public, anon, authenticated;

drop trigger if exists video_daily_views_check on public.video_daily_views;
create trigger video_daily_views_check
  before insert on public.video_daily_views
  for each row execute function private.check_g_room_creator();

drop trigger if exists g_room_lessons_check on public.g_room_lessons;
create trigger g_room_lessons_check
  before insert on public.g_room_lessons
  for each row execute function private.check_g_room_creator();

alter table public.video_daily_views enable row level security;
revoke all on public.video_daily_views from public, anon, authenticated;
revoke all on public.video_daily_views from service_role;
grant select, insert, update, delete on public.video_daily_views to service_role;

alter table public.g_room_lessons enable row level security;
revoke all on public.g_room_lessons from public, anon, authenticated;
revoke all on public.g_room_lessons from service_role;
grant select, insert, update, delete on public.g_room_lessons to service_role;

create or replace function private.purge_g_room_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.video_daily_views where user_id = new.id;
  delete from public.g_room_lessons where user_id = new.id;
  return new;
end;
$$;
revoke all on function private.purge_g_room_on_close() from public, anon, authenticated;

drop trigger if exists g_room_purge_on_close on public.profiles;
create trigger g_room_purge_on_close
  after update of banned_reason on public.profiles
  for each row
  when (new.banned_reason = 'account_closed' and old.banned_reason is distinct from 'account_closed')
  execute function private.purge_g_room_on_close();

comment on table public.video_daily_views is
  'G room (0067): views of each recent video by the end of each of its first 28 days, from YouTube Analytics or a daily TikTok/Twitch snapshot. Kept 60 days. Service role only. Deleted on disconnect and account close.';
comment on table public.g_room_lessons is
  'G room (0067): the weekly lesson G picked, why, the median views at the time, and whether the creator tried it. Service role only. Deleted when the account is closed.';
