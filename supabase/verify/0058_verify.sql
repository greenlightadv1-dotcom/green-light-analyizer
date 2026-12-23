-- Read-only checks for 0058.
select 'columns exist', (select count(*) from information_schema.columns where table_name='media_kits' and column_name in ('shorts_median_views','shorts_views_sample')) = 2;
select 'authenticated cannot write them', not has_column_privilege('authenticated','public.media_kits','shorts_median_views','update') and not has_column_privilege('authenticated','public.media_kits','shorts_median_views','insert');
