/**
 * Wallet money rules: pure, no I/O, no "server-only", so `node --test` can run
 * them. The database (migration 0050) is the authority on balances; this file
 * only previews what it will do, parses what a person typed, and maps its
 * refusals to dictionary keys.
 *
 * Money is integer cents everywhere. A dollar string is parsed to cents once,
 * at the edge, and formatted back only for display.
 */

/**
 * The platform's fees on a deal (owner decision, 2027-01-02; was 4 % + 3 %):
 * 5 % is added to what the company pays, 5 % comes off what the creator
 * receives, 10 % in all. In basis points so the maths stays integer. Mirrored
 * in the collaborations.fee_*_bps column defaults (migration 0072).
 *
 * The same numbers must be in Terms §6 before money moves for real. That text
 * is for legal review; this file does not decide it.
 */
export const COMPANY_FEE_BPS = 500;
export const CREATOR_FEE_BPS = 500;

/**
 * The wallet is paused (legal review, 2026-12-26). Taking a company's money,
 * holding it for a deal and paying it out to a creator is a payment service
 * under Egyptian law (Central Bank Law 194/2020, art. 184), and Green Light
 * holds no such licence. Until a licensed payment provider (Kashier's
 * platforms model) collects, holds and pays out deal money, the company pays
 * the creator directly and Green Light collects only its own fees.
 *
 * While this is true: no top-up is recorded, no deal amount is put on hold
 * and no withdrawal is requested (the server actions refuse, not only the
 * buttons), and the wallet page says "coming soon". The tables and the
 * database functions of migration 0050 are left as they are; nothing stored
 * is deleted. The live database held no wallet money on the day this was set.
 */
export const WALLET_PAUSED = true;

/** Smallest withdrawal, in cents. Mirrored in 0050's wallet_request_withdrawal. */
export const MIN_WITHDRAWAL_CENTS = 1000;
/** Smallest and largest amount in one move. Mirrored in 0050. */
export const MIN_AMOUNT_CENTS = 100;
export const MAX_AMOUNT_CENTS = 100_000_000;

export const WITHDRAWAL_METHODS = ["instapay", "vodafone_cash", "paypal", "bank_transfer"] as const;
export type WithdrawalMethod = (typeof WITHDRAWAL_METHODS)[number];

/** Same rounding as public.wallet_fee_cents: half up, integer only. */
export function feeCents(amountCents: number, bps: number): number {
  return Math.floor((amountCents * bps + 5000) / 10000);
}

export type DealSplit = {
  amountCents: number;
  /** What leaves the company's available balance. */
  companyPaysCents: number;
  companyFeeCents: number;
  /** What the creator receives once the deal is released. */
  creatorGetsCents: number;
  creatorFeeCents: number;
  platformKeepsCents: number;
};

export function splitDeal(amountCents: number): DealSplit {
  const companyFeeCents = feeCents(amountCents, COMPANY_FEE_BPS);
  const creatorFeeCents = feeCents(amountCents, CREATOR_FEE_BPS);
  return {
    amountCents,
    companyFeeCents,
    companyPaysCents: amountCents + companyFeeCents,
    creatorFeeCents,
    creatorGetsCents: amountCents - creatorFeeCents,
    platformKeepsCents: companyFeeCents + creatorFeeCents,
  };
}

/**
 * Parse what a person typed into cents. Accepts "500", "500.5", "1,250.75" and
 * Arabic-Indic digits and separators; refuses anything else (a minus sign,
 * three decimals, letters). Returns null when it is not a usable amount.
 */
export function parseAmountToCents(input: string): number | null {
  const ascii = input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .replace(/[٬,\s]/g, "")
    .trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(ascii)) return null;
  const [whole, frac = ""] = ascii.split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents < MIN_AMOUNT_CENTS || cents > MAX_AMOUNT_CENTS) return null;
  return cents;
}

/** "$1,234.50" — USD, the unit every deal is priced in. */
export function formatCents(cents: number, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "USD", minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}

/** A deal's offered_amount (dollars, numeric(10,2)) as cents, or null. */
export function dollarsToCents(amount: number | null | undefined): number | null {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) return null;
  return Math.round(Number(amount) * 100);
}

/**
 * The database raises 'wallet:<code>'. Anything else is an unexpected failure
 * and must not leak its text to the page.
 */
const KNOWN = new Set([
  "not_allowed", "bad_amount", "bad_fee", "bad_method", "bad_details", "bad_outcome",
  "deal_not_agreed", "already_funded", "not_funded", "insufficient_funds", "already_resolved", "not_found",
  "paused",
]);
export function walletErrorKey(message: string | null | undefined): string {
  const code = /wallet:([a-z_]+)/.exec(message ?? "")?.[1];
  return code && KNOWN.has(code) ? `wallet.errors.${code}` : "wallet.errors.failed";
}

export type EscrowStage = "none" | "funded" | "working" | "released" | "refunded";

/** Where a deal's money is, for the deal room. */
export function escrowStage(escrow: { status: "held" | "released" | "refunded"; work_started_at: string | null } | null): EscrowStage {
  if (!escrow) return "none";
  if (escrow.status === "released") return "released";
  if (escrow.status === "refunded") return "refunded";
  return escrow.work_started_at ? "working" : "funded";
}

/**
 * What the creator receives from an agreed amount in dollars, for the screens
 * where they say yes to a price (v0.0.1). The same split the wallet uses
 * (splitDeal), so the line before agreeing matches the release after delivery.
 * null when there is no usable amount.
 */
export function creatorNetFromDollars(amountUsd: number | string | null | undefined): { amountCents: number; netCents: number; feeCents: number } | null {
  const cents = dollarsToCents(amountUsd === null || amountUsd === undefined || amountUsd === "" ? null : Number(amountUsd));
  if (cents === null || cents <= 0) return null;
  const split = splitDeal(cents);
  return { amountCents: cents, netCents: split.creatorGetsCents, feeCents: split.creatorFeeCents };
}

/**
 * What moves on a deal under the deal contract (2026-12-26, clauses 6.2 and
 * 7.1): the company pays Green Light the platform fee (its own share plus the
 * creator's) before the deal starts, then pays the creator the amount minus
 * the creator's share directly. The rates come from the deal's own row, so a
 * later change of rates does not touch an agreed deal. The totals are the
 * same as splitDeal's: the company pays the amount plus its share, the
 * creator keeps the amount minus theirs.
 */
export type DealPayments = {
  amountCents: number;
  /** Paid by the company to Green Light, through the payment link. */
  platformFeeCents: number;
  companyFeeCents: number;
  creatorFeeCents: number;
  /** Paid by the company straight to the creator. */
  creatorTransferCents: number;
  /** platformFeeCents + creatorTransferCents. */
  companyTotalCents: number;
};

export function dealPayments(
  amountCents: number,
  companyBps: number = COMPANY_FEE_BPS,
  creatorBps: number = CREATOR_FEE_BPS,
): DealPayments {
  const companyFeeCents = feeCents(amountCents, companyBps);
  const creatorFeeCents = feeCents(amountCents, creatorBps);
  const creatorTransferCents = amountCents - creatorFeeCents;
  const platformFeeCents = companyFeeCents + creatorFeeCents;
  return {
    amountCents,
    platformFeeCents,
    companyFeeCents,
    creatorFeeCents,
    creatorTransferCents,
    companyTotalCents: platformFeeCents + creatorTransferCents,
  };
}
