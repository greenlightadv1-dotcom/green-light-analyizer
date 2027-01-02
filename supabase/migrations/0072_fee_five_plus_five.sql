-- 0072_fee_five_plus_five.sql
--
-- Green Light's platform service fee becomes 10% of the deal: 5% the
-- company's and 5% the creator's (owner decision, 2027-01-02; it was 7%:
-- 4% + 3%, migration 0062). The flow is unchanged: the company pays the whole
-- fee to Green Light once the deal is agreed, then pays the creator the deal
-- amount minus the creator's 5% directly. Green Light still never receives,
-- holds or moves deal money.
--
-- The rates live on each collaboration row, so a deal keeps the rate it was
-- agreed at (clause 6.2). This migration:
--   1. sets the column defaults to 500 / 500 for every new collaboration;
--   2. moves collaborations that are still negotiating (no terms agreed, no
--      fee paid) to the new rates, the same rule the Terms apply to open deals.
-- Agreed, completed and cancelled collaborations keep their 400 / 300.
--
-- lib/wallet/money.ts (COMPANY_FEE_BPS, CREATOR_FEE_BPS) and lib/plans.ts
-- mirror these numbers.

alter table public.collaborations
  alter column fee_company_bps set default 500,
  alter column fee_creator_bps set default 500;

update public.collaborations
  set fee_company_bps = 500, fee_creator_bps = 500, updated_at = now()
  where status = 'negotiating'
    and agreed_at is null
    and fee_paid_at is null
    and (fee_company_bps <> 500 or fee_creator_bps <> 500);
