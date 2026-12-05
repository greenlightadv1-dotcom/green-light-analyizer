-- Read-only checks for 0046. Every ok must be true.
select 'channel_profile columns exist', (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'media_kits' and column_name in ('channel_profile', 'channel_profile_updated_at', 'recent_daily_ideas')) = 3;
select 'clients cannot write channel_profile', not has_column_privilege('authenticated', 'public.media_kits', 'channel_profile', 'update');
select 'clients cannot write channel_profile_updated_at', not has_column_privilege('authenticated', 'public.media_kits', 'channel_profile_updated_at', 'update');
select 'clients cannot write recent_daily_ideas', not has_column_privilege('authenticated', 'public.media_kits', 'recent_daily_ideas', 'update');
