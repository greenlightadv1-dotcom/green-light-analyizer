-- Facebook Page connections (owner request, 2026-12-22): a creator can connect
-- their Page and have its public counts synced, like TikTok (0042).
-- Widens CHECK constraints only; no data changes.

alter table public.oauth_connections
  drop constraint if exists oauth_connections_platform_check;
alter table public.oauth_connections
  add constraint oauth_connections_platform_check
  check (platform in ('youtube', 'instagram', 'twitch', 'kick', 'tiktok', 'facebook'));

alter table public.media_kits
  drop constraint if exists media_kits_platform_check;
alter table public.media_kits
  add constraint media_kits_platform_check
  check (platform in ('youtube', 'twitch', 'kick', 'instagram', 'tiktok', 'facebook'));

alter table public.media_kit_snapshots
  drop constraint if exists media_kit_snapshots_platform_check;
alter table public.media_kit_snapshots
  add constraint media_kit_snapshots_platform_check
  check (platform in ('youtube', 'twitch', 'kick', 'instagram', 'tiktok', 'facebook'));

alter table public.media_kit_snapshots
  drop constraint if exists media_kit_snapshots_source_check;
alter table public.media_kit_snapshots
  add constraint media_kit_snapshots_source_check
  check (source in ('youtube_data_api', 'instagram_graph_api', 'twitch_helix_api', 'kick_public_api', 'tiktok_display_api', 'facebook_graph_api'));
