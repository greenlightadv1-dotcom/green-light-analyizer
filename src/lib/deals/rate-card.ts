import type { Platform, SponsorshipType } from "@/lib/types/database";
import { CATEGORY_CPM, DEFAULT_CPM, TYPE_MULTIPLIER } from "../ai/heuristic.ts";

/**
 * The creator's own price list (rate card), per platform and per deliverable,
 * and how it sits beside the price the stats give (owner request, 2026-12-19).
 *
 * The rule: a company sees both numbers side by side. The price that counts is
 * the creator's own, unless the stats price is higher, in which case the stats
 * price counts. With only one of the two, that one counts.
 *
 * The stats price is the same arithmetic as the rule-based engine
 * (heuristic.ts) and the Deal Room's suggested rate (negotiation.ts), minus the
 * audience-geography factor, because there is no offer and so no target
 * countries yet when a company is browsing. Same placeholder CPM table.
 *
 * Pure — unit-tested in rate-card.test.ts.
 */

/** The deliverables a creator can price. "other" has no fixed meaning, so no fixed price. */
export const RATE_CARD_TYPES = [
  "video_dedicated",
  "integration",
  "post",
  "story_share",
  "live_mention",
] as const satisfies readonly SponsorshipType[];

export type RateCardType = (typeof RATE_CARD_TYPES)[number];

/** media_kits.rate_card: USD per deliverable, only the ones the creator priced. */
export type RateCard = Partial<Record<RateCardType, number>>;

/** Above this a price is a typo, not a rate. Matches MAX_RECOMMENDED_PRICE_USD. */
export const MAX_RATE_USD = 1_000_000;

/** The form field that carries one price on the Media Kit card. */
export function rateFieldName(type: RateCardType): string {
  return `rate_${type}`;
}

function isRateType(key: string): key is RateCardType {
  return (RATE_CARD_TYPES as readonly string[]).includes(key);
}

function cleanAmount(value: unknown): number | null {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0 || n > MAX_RATE_USD) return null;
  return Math.round(n * 100) / 100;
}

/**
 * Reads a stored rate card. Anything that is not a known deliverable with a
 * positive amount is dropped, so a bad row shows as "not set", never as a price.
 */
export function parseRateCard(raw: unknown): RateCard {
  const card: RateCard = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return card;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isRateType(key)) continue;
    const amount = cleanAmount(value);
    if (amount !== null) card[key] = amount;
  }
  return card;
}

export type RateCardFormResult =
  | { ok: true; value: RateCard }
  | { ok: false; error: string };

/**
 * Reads the price fields from the Media Kit form. An empty field means "no
 * price for this one"; a field that is filled but not a usable amount is an
 * error, so a typo is never saved as a blank.
 */
export function readRateCardForm(get: (name: string) => unknown): RateCardFormResult {
  const value: RateCard = {};
  for (const type of RATE_CARD_TYPES) {
    const raw = get(rateFieldName(type));
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text) continue;
    const amount = /^\d+(\.\d{1,2})?$/.test(text) ? cleanAmount(text) : null;
    if (amount === null) return { ok: false, error: "rateCard.invalidPrice" };
    value[type] = amount;
  }
  return { ok: true, value };
}

/** True when the form carried any price field at all (an older page may not). */
export function formHasRateCard(has: (name: string) => boolean): boolean {
  return RATE_CARD_TYPES.some((type) => has(rateFieldName(type)));
}

export type RateKitStats = {
  avg_views: number | null;
  engagement_rate: number | string | null;
  content_category: string | null;
};

/**
 * What the stats say one deliverable is worth on one platform, USD.
 * null when there is no reach on file: no reach, no stats price.
 */
export function statsPriceUsd(kit: RateKitStats, type: RateCardType): number | null {
  const views = Number(kit.avg_views ?? 0);
  if (!Number.isFinite(views) || views <= 0) return null;
  const cpm = CATEGORY_CPM[kit.content_category?.trim().toLowerCase() ?? ""] ?? DEFAULT_CPM;
  const typeMult = TYPE_MULTIPLIER[type] ?? 0.35;
  const engagementRaw = kit.engagement_rate === null || kit.engagement_rate === "" ? NaN : Number(kit.engagement_rate);
  const engagement = Number.isFinite(engagementRaw) ? engagementRaw : 3;
  const engagementMult = Math.min(Math.max(engagement / 4, 0.6), 1.6);
  const base = (views / 1000) * cpm * typeMult * engagementMult;
  return Math.max(Math.round(base / 10) * 10, 25);
}

export type PriceBasis = "creator" | "stats";

export type RatePrice = {
  creatorUsd: number | null;
  statsUsd: number | null;
  /** The price that counts. */
  priceUsd: number;
  basis: PriceBasis;
};

/**
 * The owner's rule: the creator's price counts unless the stats price is
 * higher. null when neither exists.
 */
export function resolvePrice(creatorUsd: number | null, statsUsd: number | null): RatePrice | null {
  if (creatorUsd === null && statsUsd === null) return null;
  if (creatorUsd === null) return { creatorUsd, statsUsd, priceUsd: statsUsd as number, basis: "stats" };
  if (statsUsd === null || statsUsd <= creatorUsd) {
    return { creatorUsd, statsUsd, priceUsd: creatorUsd, basis: "creator" };
  }
  return { creatorUsd, statsUsd, priceUsd: statsUsd, basis: "stats" };
}

export type RateCardKit = RateKitStats & {
  platform: Platform | string;
  rate_card: unknown;
};

export type RateRow = RatePrice & { platform: string; type: RateCardType };

/**
 * Every platform × deliverable that has at least one price, for the company's
 * view. Platforms keep the order they come in; deliverables follow
 * RATE_CARD_TYPES.
 */
export function buildRateTable(kits: RateCardKit[]): RateRow[] {
  const rows: RateRow[] = [];
  for (const kit of kits) {
    const card = parseRateCard(kit.rate_card);
    for (const type of RATE_CARD_TYPES) {
      const price = resolvePrice(card[type] ?? null, statsPriceUsd(kit, type));
      if (price) rows.push({ platform: String(kit.platform), type, ...price });
    }
  }
  return rows;
}
