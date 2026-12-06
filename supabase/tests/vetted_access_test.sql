-- 0048 / 0049 regression: an unvetted (pending_verification) or banned company
-- cannot read marketplace data, and a self-opened case cannot be submitted
-- before the profile's email is verified. Rolls back; leaves nothing behind.
BEGIN;

INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','c@test.local','x',NOW(),NOW()),
  ('bbbbbbbb-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','pend@test.local','x',NOW(),NOW()),
  ('bbbbbbbb-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','act@test.local','x',NOW(),NOW());
INSERT INTO public.profiles (id, full_name, role, primary_email, account_status) VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001','Creator','creator','c@test.local','active'),
  ('bbbbbbbb-0000-0000-0000-000000000002','Pending Co','company','pend@test.local','pending_verification'),
  ('bbbbbbbb-0000-0000-0000-000000000003','Active Co','company','act@test.local','active');
INSERT INTO public.media_kits (creator_id, platform, avg_views) VALUES ('bbbbbbbb-0000-0000-0000-000000000001','youtube',1000);

CREATE TEMP TABLE r(id int, test text, expected text, got text) ON COMMIT DROP;
GRANT ALL ON TABLE r TO authenticated, anon, service_role;

DO $test$
DECLARE n int; v_case uuid;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','bbbbbbbb-0000-0000-0000-000000000002','role','authenticated')::text, true);
  SELECT count(*) INTO n FROM public.media_kits;
  INSERT INTO r VALUES (1,'pending company reads media_kits','0 rows', n||' rows');
  SELECT count(*) INTO n FROM public.creator_directory();
  INSERT INTO r VALUES (2,'pending company lists the directory','0 rows', n||' rows');

  RESET ROLE; SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','bbbbbbbb-0000-0000-0000-000000000003','role','authenticated')::text, true);
  SELECT count(*) INTO n FROM public.media_kits;
  INSERT INTO r VALUES (3,'active company reads media_kits','1 rows', n||' rows');

  RESET ROLE;
  UPDATE public.profiles SET banned_at = now() WHERE id = 'bbbbbbbb-0000-0000-0000-000000000003';
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','bbbbbbbb-0000-0000-0000-000000000003','role','authenticated')::text, true);
  SELECT count(*) INTO n FROM public.media_kits;
  INSERT INTO r VALUES (4,'banned company reads media_kits','0 rows', n||' rows');
  RESET ROLE;

  -- Submitting a self-opened case needs profiles.email_verified_at.
  INSERT INTO public.verification_cases (profile_id, kind, details, status)
  VALUES ('bbbbbbbb-0000-0000-0000-000000000002','company_kyb','{}'::jsonb,'draft') RETURNING id INTO v_case;
  BEGIN
    UPDATE public.verification_cases SET status = 'submitted' WHERE id = v_case;
    INSERT INTO r VALUES (5,'submit with unverified email','blocked','allowed');
  EXCEPTION WHEN others THEN
    INSERT INTO r VALUES (5,'submit with unverified email','blocked','blocked: '||split_part(SQLERRM,E'\n',1));
  END;
  UPDATE public.profiles SET email_verified_at = now() WHERE id = 'bbbbbbbb-0000-0000-0000-000000000002';
  BEGIN
    UPDATE public.verification_cases SET status = 'submitted' WHERE id = v_case;
    INSERT INTO r VALUES (6,'submit with verified email','email gate passes','email gate passes');
  EXCEPTION WHEN others THEN
    INSERT INTO r VALUES (6,'submit with verified email','email gate passes',
      CASE WHEN SQLERRM LIKE '%email_unverified%' THEN 'blocked by email' ELSE 'email gate passes' END);
  END;
END
$test$;

SELECT id, test, expected, got,
       CASE WHEN (expected = 'blocked' AND got LIKE 'blocked:%email_unverified%') OR expected = got THEN 'PASS' ELSE '*** FAIL ***' END AS verdict
FROM r ORDER BY id;
ROLLBACK;
