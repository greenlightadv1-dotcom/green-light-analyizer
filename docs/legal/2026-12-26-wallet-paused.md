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
  approval emails, pricing and collaboration notes describe the flow of the deal contract
  (clauses 6.2, 7 and 15.3, same day): the company pays Green Light a 7% platform service fee
  (4% its own, 3% the creator's, paid on the creator's behalf) before the deal starts, then pays
  the creator the amount minus 3% directly. The totals are the same as before (company pays the
  amount + 4%, creator keeps the amount − 3%), so every calculation stays as it is.
- Nothing stored is deleted and no migration is needed. The tables and functions of 0050 stay.
  The live database had no wallet money, escrow, withdrawal or ledger entry on 2026-12-26.

**Not done here.** Terms clause 6 (the Terms PR), the deal steps themselves (fee step, proof of
transfer, receipt confirmation: a separate PR on top of this one), and the Kashier payment link,
which waits on the merchant account.
