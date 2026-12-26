# Deal money steps: 7% platform fee, direct payment, proof and confirmation (2026-12-26)

Owner's ask in the legal channel ("ابعتلي الحاجات اللي عايزة تتطور على المنصة"), passed on with
the deal contract (Claude Doc 7sy5kosRYvqYqoaqmvPjuY, clauses 2.1, 4.2, 6.2, 7.1-7.3, 15.3).
Green Light never receives, holds or moves deal money.

## The flow (collaborations, migration 0062)

1. Terms agreed: the collaboration is active and Green Light's platform service fee is due:
   7% of the deal (4% the company's, 3% the creator's, paid by the company on the creator's
   behalf). The rates are copied onto the deal, so a later rate change does not touch it.
2. The company pays the fee through a payment link. **Until Kashier is connected**, an admin
   pastes the link on the collaboration page and marks the fee paid once it reaches Green
   Light's account. Before that the creator cannot submit work.
3. The creator submits drafts; the company approves within 3 working days, or the draft counts
   as approved.
4. The company pays the creator the amount minus 3% directly (to the InstaPay, wallet or bank
   account the creator wrote for this deal) and records the proof: reference, date, amount and
   an optional receipt link.
5. The creator confirms the money arrived or disputes within 3 working days; no answer counts as
   received and the deal is marked paid. Then the creator publishes and adds the link. The
   company can complete the collaboration only after the money arrived.
6. Cancellation after the fee is paid: if the creator cancels, the fee is marked "refund due"
   (refund or credit, the company's choice); if the company cancels, the fee is kept. An admin
   records what was done; the refund itself happens outside the site.

Totals are unchanged from the old 4% / 3% split (company pays amount + 4%, creator keeps
amount − 3%), so the campaign report's cost, the creator-net lines and the company forecast
need no change (`dealPayments` in `src/lib/wallet/money.ts`, tested against `splitDeal`).

## The wallet

The wallet page is now a ledger, not a balance: per agreed deal, its value, the fee to Green
Light, the amount to the creator and where the money steps stand, with a link to the deal.
No top-up, hold or withdrawal (the server actions of 0050 still refuse while
`WALLET_PAUSED`). Admins see every deal on /admin/wallet.

## Limits

- Working days skip Friday and Saturday only; Egyptian public holidays are not known.
- Deemed approvals and receipts are applied when someone opens the collaboration
  (`collab_apply_deadlines`), not by a timer. A scheduled job can call the same function later.
- The proof is recorded, not checked: Green Light does not see the transfer.
- The deal value is in US dollars, as everywhere on the site.
- The flow covers collaborations (deals from a brief). Deals that arrive by email stay as they
  are, with the direct-payment note in the deal room.

## Waiting on the owner

- Migration 0062 must be applied to the live database before this is merged (his yes).
- Kashier: merchant account details, then a webhook can call the same "fee paid" step and
  generate the link per deal.
