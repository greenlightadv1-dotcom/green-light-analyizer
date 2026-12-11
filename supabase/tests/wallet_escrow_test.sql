-- Green Light — 0050: wallet and deal escrow.
-- Runs inside a transaction that rolls back.
BEGIN;

INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
VALUES
  ('dddddddd-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cr@test.local','x',NOW(),NOW()),
  ('dddddddd-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','co@test.local','x',NOW(),NOW()),
  ('dddddddd-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','ad@test.local','x',NOW(),NOW()),
  ('dddddddd-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','co2@test.local','x',NOW(),NOW());

INSERT INTO public.profiles (id, full_name, role, primary_email) VALUES
  ('dddddddd-0000-0000-0000-000000000001','Creator','creator','cr@gmail.com'),
  ('dddddddd-0000-0000-0000-000000000002','Acme','company','ceo@acme.example'),
  ('dddddddd-0000-0000-0000-000000000003','Admin','admin','admin@greenlightadvs.com'),
  ('dddddddd-0000-0000-0000-000000000004','Other Co','company','x@other.example');

INSERT INTO public.deal_chats (id, creator_id, company_id, sender_email, sponsorship_type, deal_status) VALUES
  ('dddddddd-0000-0000-0000-0000000000a1','dddddddd-0000-0000-0000-000000000001','dddddddd-0000-0000-0000-000000000002','Acme','post','agreed'),
  ('dddddddd-0000-0000-0000-0000000000a2','dddddddd-0000-0000-0000-000000000001','dddddddd-0000-0000-0000-000000000002','Acme','post','agreed'),
  ('dddddddd-0000-0000-0000-0000000000a3','dddddddd-0000-0000-0000-000000000001','dddddddd-0000-0000-0000-000000000002','Acme','post','negotiating'),
  ('dddddddd-0000-0000-0000-0000000000e1','dddddddd-0000-0000-0000-000000000001',NULL,'brand@sponsor.example','post','agreed');

DO $test$
DECLARE
  CR constant uuid := 'dddddddd-0000-0000-0000-000000000001';
  CO constant uuid := 'dddddddd-0000-0000-0000-000000000002';
  AD constant uuid := 'dddddddd-0000-0000-0000-000000000003';
  CO2 constant uuid := 'dddddddd-0000-0000-0000-000000000004';
  A1 constant uuid := 'dddddddd-0000-0000-0000-0000000000a1';
  A2 constant uuid := 'dddddddd-0000-0000-0000-0000000000a2';
  A3 constant uuid := 'dddddddd-0000-0000-0000-0000000000a3';
  E1 constant uuid := 'dddddddd-0000-0000-0000-0000000000e1';
  w public.wallets; n int; v text; s bigint; wid uuid;
BEGIN
  -- 1. Fee rounding is half-up integer math: 4 % of $333.33 = $13.3332 -> 1333 cents.
  IF public.wallet_fee_cents(33333, 400) <> 1333 THEN RAISE EXCEPTION 'FAIL 1: fee %', public.wallet_fee_cents(33333, 400); END IF;
  IF public.wallet_fee_cents(50000, 300) <> 1500 THEN RAISE EXCEPTION 'FAIL 1b'; END IF;
  RAISE NOTICE 'PASS 1: fee maths is integer and rounds half up';

  -- 2. Only an admin can credit, and only a company.
  BEGIN PERFORM public.wallet_admin_credit(CO, CO, 10000, 'x'); RAISE EXCEPTION 'FAIL 2a';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_allowed' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_admin_credit(AD, CR, 10000, 'x'); RAISE EXCEPTION 'FAIL 2b';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_allowed' THEN RAISE; END IF; END;
  RAISE NOTICE 'PASS 2: a non-admin cannot credit, a creator cannot be credited';

  -- 3. Credit $1000.
  PERFORM public.wallet_admin_credit(AD, CO, 100000, 'InstaPay ref 123');
  SELECT * INTO w FROM public.wallets WHERE profile_id = CO;
  IF w.available_cents <> 100000 OR w.held_cents <> 0 THEN RAISE EXCEPTION 'FAIL 3'; END IF;
  RAISE NOTICE 'PASS 3: top-up lands in available';

  -- 4. Funding needs an agreed deal, the company that owns it, and money.
  BEGIN PERFORM public.wallet_fund_deal(A3, CO, 50000, 400, 300); RAISE EXCEPTION 'FAIL 4a';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:deal_not_agreed' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_fund_deal(A1, CO2, 50000, 400, 300); RAISE EXCEPTION 'FAIL 4b';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_allowed' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_fund_deal(E1, CO, 50000, 400, 300); RAISE EXCEPTION 'FAIL 4c (email room)';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_allowed' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_fund_deal(A1, CO, 200000, 400, 300); RAISE EXCEPTION 'FAIL 4d';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:insufficient_funds' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_fund_deal(A1, CO, 50000, 9000, 300); RAISE EXCEPTION 'FAIL 4e';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:bad_fee' THEN RAISE; END IF; END;
  RAISE NOTICE 'PASS 4: funding refused for wrong status, wrong company, email room, no money, absurd fee';

  -- 5. Fund $500: company holds $500 + 4 % ($20) = $520.
  PERFORM public.wallet_fund_deal(A1, CO, 50000, 400, 300);
  SELECT * INTO w FROM public.wallets WHERE profile_id = CO;
  IF w.available_cents <> 48000 OR w.held_cents <> 52000 THEN RAISE EXCEPTION 'FAIL 5: % / %', w.available_cents, w.held_cents; END IF;
  RAISE NOTICE 'PASS 5: funding moves amount + company fee from available to held';

  -- 6. A deal cannot be funded twice.
  BEGIN PERFORM public.wallet_fund_deal(A1, CO, 50000, 400, 300); RAISE EXCEPTION 'FAIL 6';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:already_funded' THEN RAISE; END IF; END;
  RAISE NOTICE 'PASS 6: one live escrow per deal';

  -- 7. Before work starts the company can cancel and gets everything back, fee included.
  IF public.wallet_refund_deal(A1, CO) <> 'refunded' THEN RAISE EXCEPTION 'FAIL 7a'; END IF;
  SELECT * INTO w FROM public.wallets WHERE profile_id = CO;
  IF w.available_cents <> 100000 OR w.held_cents <> 0 THEN RAISE EXCEPTION 'FAIL 7b: % / %', w.available_cents, w.held_cents; END IF;
  RAISE NOTICE 'PASS 7: cancel before work returns the full amount to the company';

  -- 8. Re-fund, creator starts work: now a company cancel opens a dispute and the money stays held.
  PERFORM public.wallet_fund_deal(A1, CO, 50000, 400, 300);
  BEGIN PERFORM public.wallet_start_work(A1, CO); RAISE EXCEPTION 'FAIL 8a';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_allowed' THEN RAISE; END IF; END;
  PERFORM public.wallet_start_work(A1, CR);
  IF public.wallet_refund_deal(A1, CO) <> 'disputed' THEN RAISE EXCEPTION 'FAIL 8b'; END IF;
  SELECT * INTO w FROM public.wallets WHERE profile_id = CO;
  IF w.held_cents <> 52000 THEN RAISE EXCEPTION 'FAIL 8c: money moved on a dispute'; END IF;
  SELECT deal_status INTO v FROM public.deal_chats WHERE id = A1;
  IF v <> 'disputed' THEN RAISE EXCEPTION 'FAIL 8d: status %', v; END IF;
  RAISE NOTICE 'PASS 8: after work starts a company cancel is a dispute, money stays held';

  -- 9. The creator can still cancel (refund), and an admin can settle.
  IF public.wallet_refund_deal(A1, CR) <> 'refunded' THEN RAISE EXCEPTION 'FAIL 9a'; END IF;
  SELECT * INTO w FROM public.wallets WHERE profile_id = CO;
  IF w.available_cents <> 100000 OR w.held_cents <> 0 THEN RAISE EXCEPTION 'FAIL 9b'; END IF;
  RAISE NOTICE 'PASS 9: the creator can cancel; the company gets the money back';

  -- 10. A stranger cannot refund or release.
  PERFORM public.wallet_fund_deal(A2, CO, 50000, 400, 300);
  BEGIN PERFORM public.wallet_release_deal(A2, CO2); RAISE EXCEPTION 'FAIL 10a';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_allowed' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_refund_deal(A2, CO2); RAISE EXCEPTION 'FAIL 10b';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_allowed' THEN RAISE; END IF; END;
  RAISE NOTICE 'PASS 10: only the parties or an admin can move escrowed money';

  -- 11. Release: creator gets $500 - 3 % = $485, platform keeps $20 + $15 = $35, deal is paid.
  PERFORM public.wallet_release_deal(A2, CO);
  SELECT * INTO w FROM public.wallets WHERE profile_id = CR;
  IF w.available_cents <> 48500 THEN RAISE EXCEPTION 'FAIL 11a: creator %', w.available_cents; END IF;
  SELECT * INTO w FROM public.wallets WHERE profile_id = CO;
  IF w.available_cents <> 48000 OR w.held_cents <> 0 THEN RAISE EXCEPTION 'FAIL 11b: company % / %', w.available_cents, w.held_cents; END IF;
  SELECT sum(available_delta) INTO s FROM public.wallet_entries WHERE profile_id IS NULL AND kind = 'platform_fee';
  IF s <> 3500 THEN RAISE EXCEPTION 'FAIL 11c: platform fee %', s; END IF;
  SELECT deal_status INTO v FROM public.deal_chats WHERE id = A2;
  IF v <> 'paid' THEN RAISE EXCEPTION 'FAIL 11d: status %', v; END IF;
  RAISE NOTICE 'PASS 11: release pays the creator net of their fee, keeps both fees, marks paid';

  -- 12. A released escrow cannot be released or refunded again.
  BEGIN PERFORM public.wallet_release_deal(A2, CO); RAISE EXCEPTION 'FAIL 12a';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_funded' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_refund_deal(A2, AD); RAISE EXCEPTION 'FAIL 12b';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_funded' THEN RAISE; END IF; END;
  RAISE NOTICE 'PASS 12: no double release or refund';

  -- 13. Withdrawals: minimum, balance, method, and the hold.
  BEGIN PERFORM public.wallet_request_withdrawal(CR, 500, 'instapay', 'me@instapay'); RAISE EXCEPTION 'FAIL 13a';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:bad_amount' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_request_withdrawal(CR, 99900, 'instapay', 'me@instapay'); RAISE EXCEPTION 'FAIL 13b';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:insufficient_funds' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_request_withdrawal(CR, 10000, 'bitcoin', 'x'); RAISE EXCEPTION 'FAIL 13c';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:bad_method' THEN RAISE; END IF; END;
  BEGIN PERFORM public.wallet_request_withdrawal(CO, 10000, 'instapay', 'me@instapay'); RAISE EXCEPTION 'FAIL 13d (company)';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_allowed' THEN RAISE; END IF; END;
  wid := public.wallet_request_withdrawal(CR, 20000, 'instapay', '01012345678');
  SELECT * INTO w FROM public.wallets WHERE profile_id = CR;
  IF w.available_cents <> 28500 OR w.held_cents <> 20000 THEN RAISE EXCEPTION 'FAIL 13e: % / %', w.available_cents, w.held_cents; END IF;
  RAISE NOTICE 'PASS 13: a withdrawal request holds the amount';

  -- 14. Only an admin resolves; rejection returns the money, payment removes it.
  BEGIN PERFORM public.wallet_resolve_withdrawal(CR, wid, 'paid', 'x'); RAISE EXCEPTION 'FAIL 14a';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:not_allowed' THEN RAISE; END IF; END;
  PERFORM public.wallet_resolve_withdrawal(AD, wid, 'rejected', 'wrong number');
  SELECT * INTO w FROM public.wallets WHERE profile_id = CR;
  IF w.available_cents <> 48500 OR w.held_cents <> 0 THEN RAISE EXCEPTION 'FAIL 14b'; END IF;
  wid := public.wallet_request_withdrawal(CR, 20000, 'vodafone_cash', '01012345678');
  PERFORM public.wallet_resolve_withdrawal(AD, wid, 'paid', 'sent');
  SELECT * INTO w FROM public.wallets WHERE profile_id = CR;
  IF w.available_cents <> 28500 OR w.held_cents <> 0 THEN RAISE EXCEPTION 'FAIL 14c: % / %', w.available_cents, w.held_cents; END IF;
  BEGIN PERFORM public.wallet_resolve_withdrawal(AD, wid, 'rejected', 'again'); RAISE EXCEPTION 'FAIL 14d';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:already_resolved' THEN RAISE; END IF; END;
  RAISE NOTICE 'PASS 14: reject returns the money, paid removes it, never twice';

  -- 15. The ledger always explains the balances: per wallet, and money is conserved overall.
  FOR w IN SELECT * FROM public.wallets LOOP
    SELECT coalesce(sum(available_delta),0) INTO s FROM public.wallet_entries WHERE profile_id = w.profile_id;
    IF s <> w.available_cents THEN RAISE EXCEPTION 'FAIL 15a: ledger % vs available % for %', s, w.available_cents, w.profile_id; END IF;
    SELECT coalesce(sum(held_delta),0) INTO s FROM public.wallet_entries WHERE profile_id = w.profile_id;
    IF s <> w.held_cents THEN RAISE EXCEPTION 'FAIL 15b: held ledger % vs % for %', s, w.held_cents, w.profile_id; END IF;
  END LOOP;
  -- deposits (100000) = wallets (available + held) + platform fees + paid-out withdrawals (20000)
  SELECT sum(available_cents + held_cents) INTO s FROM public.wallets;
  SELECT s + coalesce(sum(available_delta),0) INTO s FROM public.wallet_entries WHERE profile_id IS NULL;
  IF s + 20000 <> 100000 THEN RAISE EXCEPTION 'FAIL 15c: money not conserved (% + 20000 <> 100000)', s; END IF;
  RAISE NOTICE 'PASS 15: ledger matches every balance and no money is created or lost';

  -- 16. The ledger is append-only.
  BEGIN UPDATE public.wallet_entries SET note = 'x' WHERE id = (SELECT min(id) FROM public.wallet_entries); RAISE EXCEPTION 'FAIL 16a';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:ledger_is_append_only' THEN RAISE; END IF; END;
  BEGIN DELETE FROM public.wallet_entries; RAISE EXCEPTION 'FAIL 16b';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'wallet:ledger_is_append_only' THEN RAISE; END IF; END;
  RAISE NOTICE 'PASS 16: ledger rows cannot be changed or deleted';
END
$test$;

-- 17. The browser role can read its own rows only, cannot write, cannot call the functions.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'dddddddd-0000-0000-0000-000000000002', true);
DO $t$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.wallets;
  IF n <> 1 THEN RAISE EXCEPTION 'FAIL 17a: company sees % wallets', n; END IF;
  SELECT count(*) INTO n FROM public.wallet_entries WHERE profile_id IS NULL;
  IF n <> 0 THEN RAISE EXCEPTION 'FAIL 17b: platform rows visible'; END IF;
  BEGIN UPDATE public.wallets SET available_cents = 999999999; RAISE EXCEPTION 'FAIL 17c: wrote a balance';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.wallet_admin_credit('dddddddd-0000-0000-0000-000000000003','dddddddd-0000-0000-0000-000000000002',10000,'x'); RAISE EXCEPTION 'FAIL 17d: called a money function';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RAISE NOTICE 'PASS 17: the browser role reads its own wallet and cannot move money';
END $t$;
RESET ROLE;

ROLLBACK;
