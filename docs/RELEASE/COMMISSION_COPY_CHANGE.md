# Commission change: 10% flat -> 3% creator + 4% company (owner confirmed 2026-12-11)

The wallet (migration 0050) already charges 4% to the company on top of the deal amount and 3% from the creator's payout (`src/lib/wallet/money.ts`). The public copy still says 10%. Nothing below was changed, because Terms wording needs legal review and `src/lib/pricing-copy.test.ts` pins the old text.

Places that still say 10% / flat commission:
- `src/lib/plans.ts` `CREATOR_COMMISSION = "10%"` (used by Dashboard note, Terms §6, Pricing).
- `src/app/terms/page.tsx` §6 and §14 (effective-date and notice wording, `TERMS_LAST_UPDATED`).
- `src/lib/i18n/dictionaries/*` `pricing.commissionEffective`, `pricing.commissionPerDeal`, `pricing.settlementNote` (says settled manually, no in-app deduction: untrue once the wallet is live), and `dashboard.pricingNote`.
- `src/lib/pricing-copy.test.ts` asserts the old values.
- Privacy/Terms must also describe holding money in escrow before real funds move.

Suggested order: legal approves wording -> update plans.ts + copy + tests together -> publish with the new effective date.
