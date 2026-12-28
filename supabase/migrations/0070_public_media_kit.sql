-- ===========================================================================
-- 0070 — The full public media kit at /p/<slug> (owner-requested, 2026-12-28).
-- CLAUDE.md §55.
--
-- WHAT
--   The public page /p/<slug> becomes a full media kit for sponsors. Three new
--   sections, each with its own switch the creator controls (on by default,
--   like the page's other sections since 0028):
--     show_stats     — per platform: followers, 30-day follower growth, median
--                      views of recent long videos and of Shorts (separately),
--                      average live viewers, engagement rate, number of posts,
--                      and when the numbers were last read from the account.
--     show_videos    — the creator's most-watched and most recent YouTube
--                      videos (id, title, views, likes, date), shown as the
--                      video's own YouTube thumbnail linking to YouTube.
--     show_audience  — the audience's top countries, only when they come from
--                      the connected account and were read in the last 30
--                      days (the same rule as creator_directory), and the
--                      channel profile's one-line audience description.
--   The channel profile's niche, sub-niches, formats and language show with
--   the bio (show_bio).
--
--   creator_public_media_kit(slug) returns all of it as one JSON object. Like
--   creator_public_profile (0017), it is SECURITY DEFINER with a fixed field
--   list: no email, phone, inbound alias, rate card, deal, document or token
--   can leave through it. Hidden sections come back empty.
--
-- ACCESS anon + authenticated may execute (the page is public on purpose).
-- PREREQUISITES 0017, 0028 (public_profile_settings), the media kit tables.
-- IDEMPOTENT. Applied to the live database on 2026-12-28 on the owner's yes.
--
-- ROLLBACK (the page falls back to the old card; ask first):
--   drop function if exists public.creator_public_media_kit(text);
--   alter table public.public_profile_settings
--     drop column if exists show_audience,
--     drop column if exists show_videos,
--     drop column if exists show_stats;
-- ===========================================================================

alter table public.public_profile_settings
  add column if not exists show_stats boolean not null default true,
  add column if not exists show_videos boolean not null default true,
  add column if not exists show_audience boolean not null default true;

create or replace function public.creator_public_media_kit(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select
      p.id,
      coalesce(s.show_stats, true) as stats,
      coalesce(s.show_videos, true) as videos,
      coalesce(s.show_audience, true) as audience,
      coalesce(s.show_bio, true) as about
    from public.profiles p
    left join public.public_profile_settings s on s.profile_id = p.id
    where p.shareable_slug = p_slug
      and p.role = 'creator'
      and p.banned_at is null
  )
  select jsonb_build_object(
    'platforms',
    case when c.stats then coalesce((
      select jsonb_agg(k.item order by k.reach desc nulls last)
      from (
        select
          coalesce(m.subscriber_count, m.public_follower_count) as reach,
          jsonb_build_object(
            'platform', m.platform,
            'handle', m.platform_handle,
            'followers', coalesce(m.subscriber_count, m.public_follower_count),
            'followers_declared', case when coalesce(m.subscriber_count, m.public_follower_count) is null then m.declared_follower_count end,
            'growth_30d', (
              select coalesce(m.subscriber_count, m.public_follower_count) - old.subscriber_count
              from public.media_kit_snapshots old
              where old.media_kit_id = m.id
                and old.subscriber_count is not null
                and old.captured_on between current_date - 45 and current_date - 20
              order by abs(old.captured_on - (current_date - 30))
              limit 1
            ),
            'growth_base', (
              select old.subscriber_count
              from public.media_kit_snapshots old
              where old.media_kit_id = m.id
                and old.subscriber_count is not null
                and old.captured_on between current_date - 45 and current_date - 20
              order by abs(old.captured_on - (current_date - 30))
              limit 1
            ),
            'median_views', m.recent_median_views,
            'views_low', m.recent_views_low,
            'views_high', m.recent_views_high,
            'shorts_median_views', m.shorts_median_views,
            'shorts_low', m.shorts_views_low,
            'shorts_high', m.shorts_views_high,
            'avg_views_declared', case when m.recent_median_views is null and m.shorts_median_views is null and m.avg_views > 0 then m.avg_views end,
            'avg_live_viewers', nullif(m.avg_ccv, 0),
            'engagement_rate', m.engagement_rate,
            'media_count', m.media_count,
            'synced_at', coalesce(m.youtube_stats_synced_at, m.stats_synced_at),
            'top_countries', case
              when c.audience and m.audience_verified and m.verified_geo_synced_at > now() - interval '30 days'
              then m.verified_top_countries
            end
          ) as item
        from public.media_kits m
        where m.creator_id = c.id
      ) k
    ), '[]'::jsonb) else '[]'::jsonb end,
    'top_videos',
    case when c.videos then coalesce((
      select jsonb_agg(jsonb_build_object('id', v.video_id, 'title', v.title, 'views', v.view_count, 'likes', v.like_count, 'published_at', v.published_at) order by v.view_count desc nulls last)
      from (
        select * from public.media_kit_videos
        where creator_id = c.id and platform = 'youtube' and view_count is not null
        order by view_count desc nulls last
        limit 6
      ) v
    ), '[]'::jsonb) else '[]'::jsonb end,
    'recent_videos',
    case when c.videos then coalesce((
      select jsonb_agg(jsonb_build_object('id', v.video_id, 'title', v.title, 'views', v.view_count, 'likes', v.like_count, 'published_at', v.published_at) order by v.published_at desc nulls last)
      from (
        select * from public.media_kit_videos
        where creator_id = c.id and platform = 'youtube'
        order by published_at desc nulls last
        limit 6
      ) v
    ), '[]'::jsonb) else '[]'::jsonb end,
    'content',
    case when c.about then (
      select jsonb_build_object(
        'niche', m.channel_profile ->> 'niche',
        'sub_niches', m.channel_profile -> 'sub_niches',
        'formats', m.channel_profile -> 'formats',
        'language', m.channel_profile ->> 'language',
        'audience', case when c.audience then m.channel_profile ->> 'audience' end
      )
      from public.media_kits m
      where m.creator_id = c.id and m.platform = 'youtube' and m.channel_profile is not null
      limit 1
    ) end
  )
  from c;
$$;

revoke all on function public.creator_public_media_kit(text) from public;
grant execute on function public.creator_public_media_kit(text) to anon, authenticated;
