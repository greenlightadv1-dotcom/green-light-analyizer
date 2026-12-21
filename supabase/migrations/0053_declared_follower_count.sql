-- ---------------------------------------------------------------------------
-- 0053 — The follower count a creator types, for platforms that are not
-- connected yet (owner request, 2026-12-21: price the platforms that are not
-- connected from what the creator enters, until a connection fills them in).
--
-- subscriber_count stays synced-only (0014: non-NULL means a platform API
-- wrote it). This is the creator's own number, beside it, labelled
-- self-reported, like avg_views. Pricing uses it only when there is no fresh
-- synced count (src/lib/ai/market-rates.ts, pricingReach): it feeds the
-- follower floor, the lowest real-deal fee for a creator of that size.
--
-- Companies already read media_kits (0010's media_kits_select), so Discover
-- reads it directly. Additive only.
-- ---------------------------------------------------------------------------

alter table public.media_kits
  add column if not exists declared_follower_count integer;

alter table public.media_kits
  drop constraint if exists media_kits_declared_follower_count_range;
alter table public.media_kits
  add constraint media_kits_declared_follower_count_range
  check (declared_follower_count is null or (declared_follower_count >= 0 and declared_follower_count <= 2000000000));

comment on column public.media_kits.declared_follower_count is
  'Followers/subscribers as the creator typed them. Self-reported; used for pricing only when no fresh synced count exists.';

grant insert (declared_follower_count) on public.media_kits to authenticated;
grant update (declared_follower_count) on public.media_kits to authenticated;
