-- ===========================================================================
-- 0058 — Shorts reach (v0.0.1: "price Shorts from Shorts views")
-- ===========================================================================
-- A YouTube Short was priced from avg_views, the median of the newest ten
-- uploads of any length, at a third of the per-view rate of a video. A channel
-- whose Shorts reach far more (or far fewer) people than its videos got the
-- wrong price. The YouTube sync already reads each upload's length; these
-- columns keep the median views of the newest Shorts (three minutes or less,
-- lib/youtube/engagement.ts shortsMedianViews) and how many it is taken from.
-- Pricing reads them for a YouTube "post" (a Short) while the stats are fresh
-- (lib/ai/market-rates.ts pricingReach).
--
-- * Written by the server only, like 0031: authenticated holds column-level
--   grants on media_kits (0003/0007), and none is added here.
-- * YouTube public data, so 0023's retention applies: cleared with the other
--   synced stats at 29 days and on disconnect (lib/oauth/youtube-freshness.ts
--   clearedShortsViews).
-- * The code runs without this migration: the write and the clean-up are
--   best-effort and skip a missing column, and pricing falls back to the
--   recent uploads' median at the Shorts rate, as before.
--
-- IDEMPOTENT. ROLLBACK: alter table public.media_kits drop column if exists
-- shorts_median_views, drop column if exists shorts_views_sample;
-- ===========================================================================
alter table public.media_kits add column if not exists shorts_median_views integer check (shorts_median_views is null or shorts_median_views >= 0);
alter table public.media_kits add column if not exists shorts_views_sample smallint check (shorts_views_sample is null or shorts_views_sample between 0 and 50);
comment on column public.media_kits.shorts_median_views is
  'Median views of the newest Shorts (three minutes or less) among the last 50 uploads, from the YouTube Data API (0058). Service role only. Cleared with the other synced stats at 29 days.';
comment on column public.media_kits.shorts_views_sample is
  'How many Shorts shorts_median_views is the median of (0058); at least 3 when set.';
