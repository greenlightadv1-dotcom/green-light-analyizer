-- 0059 — Campaign report: tracking links, clicks and cached video views
-- (owner-requested, 2026-12-25).
--
-- A company's campaign is a brief (0026). The report at /briefs/<id>/report
-- shows, for each creator in it, the posted videos' views, the clicks on the
-- creator's own tracking link, and the cost per view. Four tables, all
-- service-role only (the page checks that the viewer owns the brief or is an
-- admin before it reads anything):
--
--   campaign_tracking      where a campaign's tracking links send people: the
--                          company's own https page, one per brief.
--   campaign_links         one tracking code per creator in a campaign
--                          (greenlightadvs.com/go/<code>).
--   campaign_link_clicks   one row per visitor per link per UTC day. The visitor
--                          is a keyed hash of day + IP + browser, so neither the
--                          IP nor the browser string is stored, and the hash
--                          changes every day. Link previews and crawlers are not
--                          recorded (lib/campaign/report.ts isCountableVisit).
--   campaign_view_snapshots the last view count read from YouTube / TikTok /
--                          Twitch for a posted video, so opening the report does
--                          not call the platform every time.
--
-- NOT APPLIED anywhere yet. Without it the report still shows views (read live,
-- not cached) and cost; clicks show as "not switched on yet" and /go/<code>
-- answers 404.
--
-- Rollback:
--   drop table if exists public.campaign_view_snapshots, public.campaign_link_clicks,
--     public.campaign_links, public.campaign_tracking;

create table if not exists public.campaign_tracking (
  brief_id uuid primary key references public.briefs(id) on delete cascade,
  destination_url text not null
    check (char_length(destination_url) <= 500 and destination_url ~ '^https://'),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_links (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9]{6,16}$'),
  brief_id uuid not null references public.briefs(id) on delete cascade,
  collaboration_id uuid not null unique references public.collaborations(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists campaign_links_brief on public.campaign_links (brief_id);

create table if not exists public.campaign_link_clicks (
  link_id uuid not null references public.campaign_links(id) on delete cascade,
  visitor_day text not null check (char_length(visitor_day) between 16 and 64),
  day date not null,
  created_at timestamptz not null default now(),
  primary key (link_id, visitor_day)
);

create table if not exists public.campaign_view_snapshots (
  deliverable_id uuid primary key references public.deliverables(id) on delete cascade,
  url text not null check (char_length(url) <= 500),
  platform text check (platform in ('youtube', 'tiktok', 'twitch')),
  status text not null
    check (status in ('ok', 'unsupported', 'not_connected', 'not_found', 'other_channel', 'unavailable')),
  views bigint check (views is null or views >= 0),
  fetched_at timestamptz not null default now()
);

alter table public.campaign_tracking enable row level security;
alter table public.campaign_links enable row level security;
alter table public.campaign_link_clicks enable row level security;
alter table public.campaign_view_snapshots enable row level security;

revoke all on public.campaign_tracking from public, anon, authenticated;
revoke all on public.campaign_links from public, anon, authenticated;
revoke all on public.campaign_link_clicks from public, anon, authenticated;
revoke all on public.campaign_view_snapshots from public, anon, authenticated;

grant select, insert, update, delete on public.campaign_tracking to service_role;
grant select, insert, update, delete on public.campaign_links to service_role;
grant select, insert, update, delete on public.campaign_link_clicks to service_role;
grant select, insert, update, delete on public.campaign_view_snapshots to service_role;
