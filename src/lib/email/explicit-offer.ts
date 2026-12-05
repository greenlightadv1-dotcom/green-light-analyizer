import { inferSponsorshipType, parseAmountToken } from "./parse.ts";
import type { SponsorshipType } from "../types/database.ts";

/**
 * What an email EXPLICITLY offers THIS creator, as opposed to any number or
 * noun that happens to be in it.
 *
 * extractOfferedAmount (parse.ts) takes the largest dollar figure anywhere in
 * the text, which is right for a sponsor writing "Budget $1,500" and wrong for
 * a marketing mail that says "from $4.54/month" or "save $20". A wrong figure
 * anchors the creator's whole negotiation (parse.ts says as much), so here a
 * figure counts only when payment wording sits next to it and no marketing
 * wording does. No figure at all is always safer than a plausible wrong one.
 *
 * Used together with the classifier's own `payment_offered` / `deliverable_named`
 * answers (ai/email-classify.ts): both must agree before a field is filled.
 */

const PAY = new RegExp(
  [
    String.raw`\b(?:pay|paid|payment|fee|fees|budget|compensat\w*|honorari\w*|remunerat\w*|rate|offer(?:ing|ed)?|flat|retainer|per (?:video|post|integration|reel|story|stream|short))\b`,
    String.raw`\b(?:we(?:'| wi)ll pay|you(?:'| wi)ll (?:receive|earn|get paid)|can offer)\b`,
    "ندفع|الدفع|مقابل|ميزانية|ميزانيتنا|أتعاب|اتعاب|مبلغ|عرضنا|نقدم لك|مكافأة|أجر|اجر",
  ].join("|"),
  "i",
);

/**
 * Wording that makes a figure a price, a discount or a product value rather
 * than a payment to the creator. Narrow phrases only: words like "from", "only"
 * or "plan" are everywhere in a genuine offer ("I'm Layla from Brightwave",
 * "a content plan") and would wrongly void its amount.
 */
const MARKETING = new RegExp(
  [
    String.raw`\b(?:discounts?|save|saving|savings|sale|coupon|promo code|black friday|cyber monday|refund|cashback|msrp|retail price|worth|value of|billed|subscription|subscribe|free trial|per month|monthly plan|annual(?:ly)?|yearly|limited[- ]time|special offer|exclusive offer)\b`,
    String.raw`(?:\$|usd)\s?\d[\d.,]*\s*(?:off\b|/\s?(?:mo|month|yr|year))`,
    String.raw`\b(?:from|starting at|only|just)\s+(?:us)?\$\s?\d`,
    "%",
    "خصم|اشتراك|شهريا|شهرياً|سنويا|تخفيض|عرض خاص",
  ].join("|"),
  "i",
);

const WINDOW = 70;

function normalizeDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٬/g, ",")
    .replace(/٫/g, ".");
}

/**
 * The largest US-dollar figure that is explicitly offered as payment, or null.
 * US dollars only, like extractOfferedAmount: no conversion at a rate nobody agreed.
 */
export function extractExplicitPayment(text: string): number | null {
  const normalized = normalizeDigits(text);
  const NUM = String.raw`(?<![\d.,])(\d(?:[\d.,]*\d)?)`;
  const patterns = [
    new RegExp(String.raw`(?:us\$|\$|usd\s*)\s*${NUM}\s*(k\b)?`, "gi"),
    new RegExp(String.raw`${NUM}\s*(k\b)?\s*(?:\$|usd\b|dollars?\b|دولار)`, "gi"),
  ];

  const found: number[] = [];
  for (const pattern of patterns) {
    for (const match of normalized.matchAll(pattern)) {
      const n = parseAmountToken(match[1]);
      if (n === null || n <= 0) continue;
      const value = match[2] ? n * 1000 : n;
      if (value > 1_000_000) continue;

      const start = match.index ?? 0;
      const around = normalized.slice(Math.max(0, start - WINDOW), start + match[0].length + WINDOW);
      if (!PAY.test(around) || MARKETING.test(around)) continue;
      found.push(value);
    }
  }
  return found.length ? Math.max(...found) : null;
}

/**
 * The deliverable the email asks for, or null when it names none. The enum's
 * `other` is returned only when a specific ask exists but fits no listed type;
 * "nothing asked" is null, never `other`.
 */
export function explicitDeliverable(text: string, deliverableNamed: boolean): SponsorshipType | null {
  if (!deliverableNamed) return null;
  return inferSponsorshipType(text);
}
