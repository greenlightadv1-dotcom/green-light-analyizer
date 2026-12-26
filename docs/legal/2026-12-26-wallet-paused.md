# Wallet paused (legal review, 2026-12-26)

Owner's ask in the legal channel: interim fixes from the legal review, one PR each.
This is the first one.

**Why.** Taking a company's money into Green Light's accounts, holding it for a deal and
paying it out to a creator is a payment service under Central Bank Law 194/2020 (art. 184),
and Green Light holds no licence for it. Until a licensed provider (Kashier's platforms model)
collects, holds and pays out deal money, the company pays the creator directly and Green Light
collects only its own fees and subscriptions.

**What changed.**
- `WALLET_PAUSED = true` in `src/lib/wallet/money.ts`.
- Refused on the server while paused: funding a deal (`fundDeal`), asking for a withdrawal
  (`requestWithdrawal`, so no payout details are taken) and recording a top-up (`creditCompany`).
  The refusal comes before any database call (`src/lib/wallet/paused.test.ts`).
- `/wallet` shows "coming soon" and how a deal is paid for now. The deal room's payment panel says
  the company pays the creator directly. The admin wallet page shows the pause instead of the
  top-up form.
- `/how-money-works`, the landing page (English markup and Arabic `public/landing/engine.js`),
  approval emails, pricing and collaboration notes describe the direct payment and the separate
  fee invoices.
- Nothing stored is deleted and no migration is needed. The tables and functions of 0050 stay.
  The live database had no wallet money, escrow, withdrawal or ledger entry on 2026-12-26.

**Not done here.** Terms clause 6 (the Terms PR), a Kashier payment link for the fee invoices,
and how the creator's payment details reach the company (open question for the owner).
