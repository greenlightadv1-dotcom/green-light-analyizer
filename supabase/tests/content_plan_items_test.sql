-- ---------------------------------------------------------------------------
-- 0047 content plan items: ownership, checks, RLS isolation, account closure.
--
--   psql "$DATABASE_URL" -f supabase/tests/content_plan_items_test.sql
--
-- Runs in a transaction and rolls back.
-- ---------------------------------------------------------------------------
BEGIN;

INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) VALUES
  ('b7000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cpi1@t.local','x',NOW(),NOW()),
  ('b7000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cpi2@t.local','x',NOW(),NOW()),
  ('b8000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cpico@t.local','x',NOW(),NOW()),
  ('b9000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cpiad@t.local','x',NOW(),NOW());
INSERT INTO public.profiles (id, full_name, role, primary_email) VALUES
  ('b7000000-0000-0000-0000-000000000001','Plan Creator One','creator','cpi1@t.local'),
  ('b7000000-0000-0000-0000-000000000002','Plan Creator Two','creator','cpi2@t.local'),
  ('b8000000-0000-0000-0000-000000000001','Plan Company','company','cpico@t.local'),
  ('b9000000-0000-0000-0000-000000000001','Plan Admin','admin','cpiad@t.local');

CREATE OR REPLACE FUNCTION pg_temp.expect_error(p_sql text, p_like text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE p_like THEN RAISE NOTICE 'PASS refused: %', SQLERRM; RETURN; END IF;
    RAISE EXCEPTION 'FAIL: % raised "%", expected %', p_sql, SQLERRM, p_like;
  END;
  RAISE EXCEPTION 'FAIL: % succeeded, expected an error', p_sql;
END $$;

DO $$
DECLARE n int; kit1 uuid; kit2 uuid; item1 uuid; r record;
  c1 uuid := 'b7000000-0000-0000-0000-000000000001';
  c2 uuid := 'b7000000-0000-0000-0000-000000000002';
  co uuid := 'b8000000-0000-0000-0000-000000000001';
  ad uuid := 'b9000000-0000-0000-0000-000000000001';
BEGIN
  -- Server (service role) writes -------------------------------------------
  SET LOCAL ROLE service_role;
  INSERT INTO public.media_kits (creator_id, platform) VALUES (c1, 'youtube') RETURNING id INTO kit1;
  INSERT INTO public.media_kits (creator_id, platform) VALUES (c2, 'youtube') RETURNING id INTO kit2;

  INSERT INTO public.content_plan_items (user_id, media_kit_id, plan_date, status, source, title, idea, hook, scenes, script, thumbnail_brief, news_refs)
    VALUES (c1, kit1, '2026-12-10', 'idea', 'ai', 'Plan A', 'An idea', 'A hook', '[{"see":"x","say":"y","seconds":10}]'::jsonb, 'Script', 'Brief', '[{"title":"News","source":"Src"}]'::jsonb)
    RETURNING id INTO item1;
  -- Several items on one day are allowed.
  INSERT INTO public.content_plan_items (user_id, plan_date, title) VALUES (c1, '2026-12-10', 'Plan A second');
  INSERT INTO public.content_plan_items (user_id, plan_date, title) VALUES (c2, '2026-12-10', 'Other creator');

  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, plan_date) values (%L, %L)', co, '2026-12-11'), 'content_plan:not_creator%');
  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, plan_date) values (%L, %L)', ad, '2026-12-11'), 'content_plan:not_creator%');
  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, media_kit_id, plan_date) values (%L, %L, %L)', c1, kit2, '2026-12-11'), 'content_plan:media_kit%');
  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, plan_date, status) values (%L, %L, %L)', c1, '2026-12-11', 'archived'), '%check%');
  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, plan_date, source) values (%L, %L, %L)', c1, '2026-12-11', 'robot'), '%check%');
  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, plan_date, title) values (%L, %L, %L)', c1, '2026-12-11', repeat('x', 161)), '%check%');
  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, plan_date, scenes) values (%L, %L, %L)', c1, '2026-12-11', '{"a":1}'), '%check%');
  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, plan_date, news_refs) values (%L, %L, %L)', c1, '2026-12-11', '[1,2,3,4,5,6,7,8,9]'), '%check%');
  PERFORM pg_temp.expect_error(format('update public.content_plan_items set user_id = %L where id = %L', c2, item1), 'content_plan:owner_immutable%');
  RAISE NOTICE 'PASS server writes, ownership and checks';
  RESET ROLE;

  -- Clients: read own rows only, never write ---------------------------------
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', c1), true);
  SELECT count(*) INTO n FROM public.content_plan_items;
  IF n <> 2 THEN RAISE EXCEPTION 'FAIL: owner sees % items, expected 2', n; END IF;
  SELECT count(*) INTO n FROM public.content_plan_items WHERE user_id = c2;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL: creator one reads creator two''s plan'; END IF;
  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, plan_date) values (%L, %L)', c1, '2026-12-12'), '%permission denied%');
  PERFORM pg_temp.expect_error(format('insert into public.content_plan_items (user_id, plan_date) values (%L, %L)', c2, '2026-12-12'), '%permission denied%');
  PERFORM pg_temp.expect_error(format('update public.content_plan_items set title = %L where user_id = %L', 'hack', c1), '%permission denied%');
  PERFORM pg_temp.expect_error(format('update public.content_plan_items set title = %L where user_id = %L', 'hack', c2), '%permission denied%');
  PERFORM pg_temp.expect_error(format('delete from public.content_plan_items where user_id = %L', c1), '%permission denied%');
  PERFORM pg_temp.expect_error(format('delete from public.content_plan_items where user_id = %L', c2), '%permission denied%');

  FOR r IN SELECT unnest(array[c2, co, ad]) AS who LOOP
    PERFORM set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', r.who), true);
    SELECT count(*) INTO n FROM public.content_plan_items WHERE user_id = c1;
    IF n <> 0 THEN RAISE EXCEPTION 'FAIL: % reads creator one''s plan', r.who; END IF;
  END LOOP;
  RESET ROLE;
  SET LOCAL ROLE anon;
  PERFORM pg_temp.expect_error('select count(*) from public.content_plan_items', '%permission denied%');
  RESET ROLE;
  RAISE NOTICE 'PASS plan items are owner-only and client-read-only';

  -- Account closure deletes the plan ------------------------------------------
  SET LOCAL ROLE service_role;
  PERFORM public.close_account(c1);
  SELECT count(*) INTO n FROM public.content_plan_items WHERE user_id = c1;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL: % plan items survived closing the account', n; END IF;
  SELECT count(*) INTO n FROM public.content_plan_items WHERE user_id = c2;
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL: closing one account touched another creator''s plan (% left)', n; END IF;
  RESET ROLE;
  RAISE NOTICE 'PASS closing an account deletes only that creator''s plan';
END $$;

ROLLBACK;
