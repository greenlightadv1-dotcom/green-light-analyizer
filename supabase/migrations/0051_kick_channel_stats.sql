-- ---------------------------------------------------------------------------
-- 0051 — Kick channel stats on the media kit (owner request, 2026-12-13).
--
-- Kick's official API (GET /public/v1/channels, scope channel:read) gives a
-- connected channel's subscriber counts and its live state, but no follower
-- count. The owner asked for followers too, so they are read from Kick's
-- public channel page instead and kept in their own columns, labelled as not
-- coming from the official API. They never go into subscriber_count, which
-- pricing treats as a synced, API-backed number.
--
-- Additive only; every column is nullable and added IF NOT EXISTS. Like
-- subscriber_count and stats_synced_at, all of them are server-written only.
-- ---------------------------------------------------------------------------

alter table public.media_kits
  add column if not exists paid_subscriber_count integer,
  add column if not exists gifted_subscriber_count integer,
  add column if not exists live_now boolean,
  add column if not exists live_viewer_count integer,
  add column if not exists live_title text,
  add column if not exists live_category text,
  add column if not exists public_follower_count integer,
  add column if not exists public_follower_count_at timestamp with time zone;

comment on column public.media_kits.paid_subscriber_count is
  'Kick: active subscribers (paid and gifted, as Kick shows them), from the official API at the last sync. Server-written only.';
comment on column public.media_kits.gifted_subscriber_count is
  'Kick: the gifted share of paid_subscriber_count, from the official API at the last sync. Server-written only.';
comment on column public.media_kits.live_now is
  'Kick: whether the channel was live at the last sync (official API). Server-written only.';
comment on column public.media_kits.live_viewer_count is
  'Kick: viewers at the last sync when live_now (official API). Server-written only.';
comment on column public.media_kits.live_title is
  'Kick: stream title at the last sync (official API). Server-written only.';
comment on column public.media_kits.live_category is
  'Kick: the channel''s category at the last sync (official API). Server-written only.';
comment on column public.media_kits.public_follower_count is
  'Kick: followers read from Kick''s public channel page, NOT its official API. Kept as last read when a later read fails. Never used as subscriber_count. Server-written only.';
comment on column public.media_kits.public_follower_count_at is
  'When public_follower_count was last read successfully.';

-- Server-written only: never writable by the browser's identity.
revoke insert (paid_subscriber_count, gifted_subscriber_count, live_now, live_viewer_count, live_title, live_category, public_follower_count, public_follower_count_at),
  update (paid_subscriber_count, gifted_subscriber_count, live_now, live_viewer_count, live_title, live_category, public_follower_count, public_follower_count_at)
  on public.media_kits from authenticated;
