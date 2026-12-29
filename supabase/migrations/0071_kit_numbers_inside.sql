-- ===========================================================================
-- 0071 — The media kit's numbers only inside Green Light (owner-requested,
-- 2026-12-29). CLAUDE.md §55.
--
-- WHAT
--   creator_public_media_kit (0070) stops returning the creator's numbers to
--   people outside Green Light. The real figures (followers, growth, views,
--   live viewers, engagement, posts, each video's views and likes, the
--   audience's countries and the audience line) come back only when the
--   caller is an active company (private.is_company()), an admin, or the
--   creator. Everyone else, signed out included (no auth.uid(): full_view is
--   coalesced to false, never null), gets each platform's name
--   and handle with "locked": true, the videos' titles and dates without
--   views, and "has_audience" (true/false) so the page can show the audience
--   section closed. The top-level "locked" says which of the two it is.
--   The page also strips the numbers on the server for any other viewer
--   (lockKit), so nothing reaches the browser even before this runs.
--
-- ACCESS unchanged: anon + authenticated may execute.
-- PREREQUISITES 0070, private.is_company(), private.is_admin().
-- IDEMPOTENT (create or replace). Applied to the live database on 2026-12-29 on the owner's yes.
--
-- ROLLBACK (ask first): re-run the function from 0070.
-- ===========================================================================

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
      -- 0071: the real numbers only for an active company, an admin, or the creator themselves.
      coalesce(private.is_company() or private.is_admin() or p.id = (select auth.uid()), false) as full_view,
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
    'locked', not c.full_view,
    -- When locked: only whether an audience section exists, so the page can show it closed.
    'has_audience', case when c.full_view then null else c.stats and c.audience and exists (
      select 1 from public.media_kits m
      where m.creator_id = c.id
        and m.audience_verified
        and m.verified_geo_synced_at > now() - interval '30 days'
        and jsonb_typeof(m.verified_top_countries) = 'array'
        and jsonb_array_length(m.verified_top_countries) > 0
    ) end,
    'platforms',
    case when c.stats then coalesce((
      select jsonb_agg(k.item order by k.reach desc nulls last)
      from (
        select
          coalesce(m.subscriber_count, m.public_follower_count) as reach,
          case when not c.full_view then jsonb_build_object(
            'platform', m.platform,
            'handle', m.platform_handle,
            'locked', true
          ) else jsonb_build_object(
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
          ) end as item
        from public.media_kits m
        where m.creator_id = c.id
      ) k
    ), '[]'::jsonb) else '[]'::jsonb end,
    'top_videos',
    case when c.videos then coalesce((
      select jsonb_agg(jsonb_build_object('id', v.video_id, 'title', v.title, 'views', case when c.full_view then v.view_count end, 'likes', case when c.full_view then v.like_count end, 'published_at', v.published_at) order by v.view_count desc nulls last)
      from (
        select * from public.media_kit_videos
        where creator_id = c.id and platform = 'youtube' and view_count is not null
        order by view_count desc nulls last
        limit 6
      ) v
    ), '[]'::jsonb) else '[]'::jsonb end,
    'recent_videos',
    case when c.videos then coalesce((
      select jsonb_agg(jsonb_build_object('id', v.video_id, 'title', v.title, 'views', case when c.full_view then v.view_count end, 'likes', case when c.full_view then v.like_count end, 'published_at', v.published_at) order by v.published_at desc nulls last)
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
        'audience', case when c.audience and c.full_view then m.channel_profile ->> 'audience' end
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
