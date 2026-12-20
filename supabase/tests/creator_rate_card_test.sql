-- ---------------------------------------------------------------------------
-- Green Light — creator rate card regression test (0052)
--
-- Runs inside a transaction that ROLLBACKs.
--
--   psql "$DATABASE_URL" -f supabase/tests/creator_rate_card_test.sql
--
-- Covers:
--   1  the creator can write their own rate_card
--   2  a malformed rate_card (unknown deliverable) is refused by the check
--   3  a zero or negative price is refused by the check
--   4  a company reads the rate card (0010: companies read media_kits)
--   5  another creator cannot change it (RLS unchanged)
-- ---------------------------------------------------------------------------

BEGIN;

INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','rc-creator@test.local','x',NOW(),NOW()),
  ('bbbbbbbb-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','rc-company@test.local','x',NOW(),NOW()),
  ('bbbbbbbb-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','rc-other@test.local','x',NOW(),NOW());

INSERT INTO public.profiles (id, full_name, role, primary_email) VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001','RC Creator','creator','rc-creator@gmail.com'),
  ('bbbbbbbb-0000-0000-0000-000000000002','RC Company','company','rc-company@test.local'),
  ('bbbbbbbb-0000-0000-0000-000000000003','RC Other','creator','rc-other@gmail.com');

INSERT INTO public.media_kits (id, creator_id, platform, avg_views, engagement_rate, content_category, rate_card)
VALUES
  ('bbbbbbbb-0000-0000-0000-0000000000f1','bbbbbbbb-0000-0000-0000-000000000001','youtube',50000,5,'tech',NULL);

CREATE TEMP TABLE r(id int, test text, expected text, got text) ON COMMIT DROP;
GRANT ALL ON TABLE r TO authenticated, anon, service_role;

DO $test$
DECLARE
  creator uuid := 'bbbbbbbb-0000-0000-0000-000000000001';
  company uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  other   uuid := 'bbbbbbbb-0000-0000-0000-000000000003';
  n       int;
  card    jsonb;
BEGIN
  -- ===== the creator writes their own prices =====
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',creator,'role','authenticated')::text, true);

  BEGIN
    UPDATE public.media_kits SET rate_card = '{"integration":400,"post":150.5}'::jsonb WHERE creator_id = creator;
    GET DIAGNOSTICS n = ROW_COUNT;
    INSERT INTO r VALUES (1,'creator writes own rate_card','1 rows', n||' rows');
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO r VALUES (1,'creator writes own rate_card','1 rows','blocked: '||split_part(SQLERRM,E'\n',1));
  END;

  BEGIN
    UPDATE public.media_kits SET rate_card = '{"other":50}'::jsonb WHERE creator_id = creator;
    INSERT INTO r VALUES (2,'unknown deliverable in rate_card','blocked','allowed');
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO r VALUES (2,'unknown deliverable in rate_card','blocked','blocked: '||split_part(SQLERRM,E'\n',1));
  END;

  BEGIN
    UPDATE public.media_kits SET rate_card = '{"post":0}'::jsonb WHERE creator_id = creator;
    INSERT INTO r VALUES (3,'zero price in rate_card','blocked','allowed');
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO r VALUES (3,'zero price in rate_card','blocked','blocked: '||split_part(SQLERRM,E'\n',1));
  END;

  -- ===== another creator cannot touch it =====
  RESET ROLE; SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',other,'role','authenticated')::text, true);
  UPDATE public.media_kits SET rate_card = '{"post":1}'::jsonb WHERE creator_id = creator;
  GET DIAGNOSTICS n = ROW_COUNT;
  INSERT INTO r VALUES (5,'other creator updates rate_card','0 rows', n||' rows');

  -- ===== a company reads it =====
  RESET ROLE; SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub',company,'role','authenticated')::text, true);
  SELECT m.rate_card INTO card FROM public.media_kits m WHERE m.creator_id = creator;
  INSERT INTO r VALUES (4,'company reads rate card','{"post": 150.5, "integration": 400}', coalesce(card::text,'null'));

  RESET ROLE;
END
$test$;

SELECT id, test, expected, got,
       CASE WHEN (expected = 'blocked' AND got LIKE 'blocked:%')
              OR (expected = 'no access' AND (got LIKE 'blocked:%' OR got = '0 rows'))
              OR (expected = got)
            THEN 'PASS' ELSE '*** FAIL ***' END AS verdict
FROM r ORDER BY id;

ROLLBACK;
