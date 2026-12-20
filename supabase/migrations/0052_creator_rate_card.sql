-- ---------------------------------------------------------------------------
-- 0052 — The creator's own price list per platform and per deliverable
-- (owner request, 2026-12-19).
--
-- Each media kit (one per platform) gets rate_card: the creator's fixed price,
-- USD, for each deliverable they price, e.g. {"integration": 400, "post": 150}.
-- A company sees it beside the price the stats give; the creator's price
-- counts unless the stats price is higher (src/lib/deals/rate-card.ts).
--
-- rate_card is the creator's own, self-reported number, so the creator may
-- write it, like avg_views. Companies already read media_kits (0010's
-- media_kits_select: no PII there), so the Discover page reads it directly;
-- no new function and no policy change.
--
-- Additive only. Until this is applied, the app shows no rate cards and saves
-- the rest of the media kit as before.
-- ---------------------------------------------------------------------------

alter table public.media_kits
  add column if not exists rate_card jsonb;

-- A CHECK constraint cannot hold a subquery, so the shape test is a function.
create or replace function private.valid_rate_card(p_card jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_card is null
    or (
      jsonb_typeof(p_card) = 'object'
      and not exists (
        select 1 from jsonb_each(p_card) e
        where e.key not in ('video_dedicated', 'integration', 'post', 'story_share', 'live_mention')
           or jsonb_typeof(e.value) <> 'number'
           or (e.value #>> '{}')::numeric <= 0
           or (e.value #>> '{}')::numeric > 1000000
      )
    );
$$;

alter table public.media_kits
  drop constraint if exists media_kits_rate_card_shape;
alter table public.media_kits
  add constraint media_kits_rate_card_shape check (private.valid_rate_card(rate_card));

comment on column public.media_kits.rate_card is
  'Creator''s own price per deliverable on this platform, USD: {"<sponsorship_type>": amount}. Self-reported; shown to companies beside the stats price.';

grant insert (rate_card) on public.media_kits to authenticated;
grant update (rate_card) on public.media_kits to authenticated;
