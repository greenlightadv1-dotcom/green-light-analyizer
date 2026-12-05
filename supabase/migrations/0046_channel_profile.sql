-- ===========================================================================
-- 0046: Stored YouTube channel profile (grounds the daily content-idea push)
-- ===========================================================================
--
-- WHAT
--   Three server-written columns on the YouTube media kit:
--     channel_profile             compact JSON describing the channel (niche,
--                                 sub-niches, language and dialect, title
--                                 style, formats and length, audience),
--                                 produced by src/lib/ai/channel-profile.ts
--     channel_profile_updated_at  when it was built (weekly refresh, 29-day cap)
--     recent_daily_ideas          the last few ideas pushed, so none repeats
--
-- WHY ON media_kits AND NOT profiles
--   The profile is derived from YouTube API data (titles, tags, description),
--   so it is "Non-Authorized Data" under the YouTube API Services Developer
--   Policies III.E.4, the same as media_kit_videos (0035). This row is already
--   inside every place that data is cleared: purgeYouTubeData (disconnect and a
--   revoked grant), the daily freshness job, and close_account (which deletes
--   the kit). A profiles column would have needed each of those changed.
--
-- WHO
--   Server only. Clients can read their own row as before, but cannot write
--   these columns (same revoke as 0035's recent_videos_complete).
--
-- PREREQUISITES 0001, 0035. IDEMPOTENT. NOT APPLIED to any database.
--
-- ROLLBACK: alter table public.media_kits
--             drop column if exists channel_profile,
--             drop column if exists channel_profile_updated_at,
--             drop column if exists recent_daily_ideas;
-- ===========================================================================

alter table public.media_kits add column if not exists channel_profile jsonb;
alter table public.media_kits add column if not exists channel_profile_updated_at timestamptz;
alter table public.media_kits add column if not exists recent_daily_ideas jsonb;

revoke update (channel_profile, channel_profile_updated_at, recent_daily_ideas) on public.media_kits from authenticated;

comment on column public.media_kits.channel_profile is
  'AI summary of the creator''s own YouTube channel (0046). Derived from YouTube API data: rebuilt weekly, cleared with it (29 days, revoke, disconnect).';
comment on column public.media_kits.recent_daily_ideas is
  '0046: the last daily content ideas pushed ({idea, sent_at}[]), newest first, for no-repeat. Cleared with the YouTube data.';
