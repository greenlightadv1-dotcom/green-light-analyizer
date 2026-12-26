-- ===========================================================================
-- 0060 — View ranges for the price-and-views forecast (v0.1.0)
-- ===========================================================================
-- A company sees, before it sends an offer on Discover, how many views the
-- creator can be expected to bring and what a fair price is (owner's release
-- plan, v0.1.0: "Price and views forecast before you offer"). A median alone
-- says what is typical, not how far the numbers usually move, so a forecast
-- built on it could only show one precise-looking figure. These columns keep
-- the middle half (25th and 75th percentile) of the same view counts the
-- medians already come from:
--
-- * recent_views_low/high: the newest ten YouTube uploads (recent_median_views,
--   0031), or a connected TikTok, Twitch or Facebook account's recent videos
--   (0042/0055).
-- * shorts_views_low/high: the newest YouTube Shorts (shorts_median_views,
--   0058).
--
-- Each is null with fewer than three known counts: no range is ever made up.
--
-- * Written by the server only, like 0031 and 0058: authenticated holds
--   column-level insert/update grants on media_kits (0003/0007), and none is
--   added here; the revoke below only makes that explicit.
-- * Read like the medians: the creator, admins, and companies under 0010's
--   media_kits select policy (Discover reads them to draw the forecast).
-- * YouTube public data, so 0023's retention applies: cleared with the other
--   synced stats at 29 days and on disconnect (lib/oauth/youtube-freshness.ts
--   clearedViewsSpread); a disconnected TikTok/Twitch/Facebook account clears
--   its range with its median (lib/connect/kit.ts).
-- * The code runs without this migration: every write and clean-up of these
--   columns is best-effort and skips a missing column, and the forecast shows
--   the median alone, saying the range comes after the next sync.
--
-- IDEMPOTENT. ROLLBACK: alter table public.media_kits
--   drop column if exists recent_views_low, drop column if exists recent_views_high,
--   drop column if exists shorts_views_low, drop column if exists shorts_views_high;
-- ===========================================================================
alter table public.media_kits add column if not exists recent_views_low integer check (recent_views_low is null or recent_views_low >= 0);
alter table public.media_kits add column if not exists recent_views_high integer check (recent_views_high is null or recent_views_high >= 0);
alter table public.media_kits add column if not exists shorts_views_low integer check (shorts_views_low is null or shorts_views_low >= 0);
alter table public.media_kits add column if not exists shorts_views_high integer check (shorts_views_high is null or shorts_views_high >= 0);

revoke insert (recent_views_low, recent_views_high, shorts_views_low, shorts_views_high),
       update (recent_views_low, recent_views_high, shorts_views_low, shorts_views_high)
  on public.media_kits from authenticated;

comment on column public.media_kits.recent_views_low is
  '25th percentile of the views recent_median_views is the median of (0060). Service role only. YouTube: cleared with the other synced stats at 29 days.';
comment on column public.media_kits.recent_views_high is
  '75th percentile of the views recent_median_views is the median of (0060). Service role only.';
comment on column public.media_kits.shorts_views_low is
  '25th percentile of the Shorts views shorts_median_views is the median of (0060). Service role only.';
comment on column public.media_kits.shorts_views_high is
  '75th percentile of the Shorts views shorts_median_views is the median of (0060). Service role only.';
