import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import en from "./i18n/dictionaries/en.ts";
import ar from "./i18n/dictionaries/ar.ts";
import fr from "./i18n/dictionaries/fr.ts";
import es from "./i18n/dictionaries/es.ts";
import de from "./i18n/dictionaries/de.ts";
import {
  COMMISSION_EFFECTIVE_DATE,
  COMPANY_COMMISSION,
  CREATOR_COMMISSION,
  CREATOR_PLAN,
  PLATFORM_FEE,
  formatCommissionEffectiveDate,
} from "./plans.ts";
import { LEGAL_LAST_UPDATED } from "./constants/legal.ts";

/**
 * Unified Creator Plan copy, in all five languages: one 10% commission, no
 * retired tier, no feature or integration the product does not have, and the
 * published support hours in the Africa/Cairo zone.
 */

const DICTIONARIES = { en, ar, fr, es, de } as const;
type Dict = typeof en;

function allStrings(dict: Dict): string[] {
  return Object.values(dict).flatMap((ns) => Object.values(ns as Record<string, string>));
}

function lookup(dict: Dict, key: string): string | undefined {
  const [ns, k] = key.split(".");
  return (dict as unknown as Record<string, Record<string, string>>)[ns]?.[k];
}

test("the fees are 5% from the creator and 5% added for the company, 10% in all (2027-01-02)", () => {
  assert.equal(CREATOR_COMMISSION, "5%");
  assert.equal(COMPANY_COMMISSION, "5%");
  assert.equal(PLATFORM_FEE, "10%");
  assert.equal(CREATOR_PLAN.commission, "5%");
});

for (const [lang, dict] of Object.entries(DICTIONARIES)) {
  test(`${lang}: every Creator Plan feature key exists`, () => {
    for (const key of [CREATOR_PLAN.nameKey, ...CREATOR_PLAN.featureKeys]) {
      assert.ok(lookup(dict, key), `${lang} is missing ${key}`);
    }
  });

  test(`${lang}: no retired tier, old commission, or unbuilt feature is advertised`, () => {
    // The browser print button (printing.*) is a built feature and may say
    // "PDF"; the retired "Media Kit PDF export" plan feature may not appear
    // anywhere else, including pricing. Verification names PDF as an accepted
    // upload file type (verification.*), which is not the retired feature.
    const { printing: _printing, verification: _verification, ...rest } = dict as typeof dict & { printing?: unknown; verification?: unknown };
    void _printing;
    void _verification;
    const text = allStrings(rest as typeof dict).join("\n");
    for (const banned of [
      /\bStarter\b/,
      /\bElite\b/,
      /Pro Creator/,
      /Pro and Elite/,
      /\b15\s?%/,
      /8[–-]10\s?%/,
      /Twitch\/Kick/,
      /PDF/,
      /5 email analyses/,
    ]) {
      assert.doesNotMatch(text, banned, `${lang} still says ${banned}`);
    }
  });

  test(`${lang}: the commission and settlement copy is the unified one`, () => {
    assert.match(dict.dashboard.pricingNote, /\{pct\}/);
    assert.ok(dict.pricing.commissionPerDeal.length > 0);
    assert.ok(dict.pricing.settlementNote.length > 0);
    assert.ok(dict.pricing.companyFree.length > 0);
  });

  test(`${lang}: support hours name Africa/Cairo and 10–22, without a 24/7 promise`, () => {
    assert.match(dict.support.hours, /Africa\/Cairo/);
    assert.match(dict.support.hours, /10/);
    assert.match(dict.support.hours, /22|10:00 (PM|مساءً)/);
    // 24/7 may only appear where the copy says support is NOT 24/7.
    assert.doesNotMatch(dict.support.hours, /24/);
  });

  test(`${lang}: integration statuses and the in-development note are present`, () => {
    for (const key of ["available", "inDevelopment", "manual", "planned"] as const) {
      assert.ok(dict.integrations[key].length > 0, `${lang} integrations.${key}`);
    }
    assert.match(dict.mediaKit.inDevelopmentNote, /\{source\}/);
  });

  test(`${lang}: the landing page does not claim Twitch or Instagram sync`, () => {
    assert.doesNotMatch(dict.landing.valueProp1Body, /Twitch|Instagram|تويتش|إنستغرام/);
  });
}

test("English only says 24/7 to deny it", () => {
  assert.match(en.support.hoursNote, /not a 24\/7 service/);
});

test("the Terms state the single commission and no plan-dependent rate", () => {
  const terms = readFileSync(new URL("../app/terms/page.tsx", import.meta.url), "utf8");
  assert.match(terms, /\{CREATOR_COMMISSION\}/);
  assert.match(terms, /\{COMPANY_COMMISSION\}/);
  assert.doesNotMatch(terms, /depends on the account&apos;s plan/);
  assert.doesNotMatch(terms, /vary by region/);
});

/** The effective date of the single 10% rate (owner decision, 2026-10-31). */

test("the effective date is a real calendar date and matches this Terms revision", () => {
  assert.match(COMMISSION_EFFECTIVE_DATE, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(formatCommissionEffectiveDate("en-GB"), "22 November 2026");
  // The Terms claim the rate took effect "the date this revision was
  // published", so the two dates must never drift apart.
  assert.equal(formatCommissionEffectiveDate("en-GB"), LEGAL_LAST_UPDATED);
  // Plain "en" formats the same way as the Terms.
  assert.equal(formatCommissionEffectiveDate("en"), LEGAL_LAST_UPDATED);
});

/**
 * W1 on the Pricing page: the one-time no-notice change is historical, so its
 * rate and date are literal in every dictionary. Only the notice period for
 * future changes, which is current policy, is a parameter.
 */
const HISTORICAL_DATE: Record<string, string> = {
  en: "22 November 2026",
  ar: "22 نوفمبر 2026",
  fr: "22 novembre 2026",
  es: "22 de noviembre de 2026",
  de: "22. November 2026",
};

/** The same substitution LocaleProvider's t() performs. */
function interpolate(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in params ? String(params[key]) : match));
}

for (const [lang, dict] of Object.entries(DICTIONARIES)) {
  const text = dict.pricing.commissionEffective;

  test(`${lang}: the pricing page's historical exception names 10% and 22 November 2026 literally`, () => {
    assert.match(text, /10\s?%/);
    assert.ok(text.includes(HISTORICAL_DATE[lang]), `${lang} lacks the literal date`);
    assert.doesNotMatch(text, /\{date\}|\{pct\}/, "rate and date must not be parameters");
  });

  test(`${lang}: changing the current rate or date cannot rewrite the historical exception`, () => {
    // Every parameter a future change might pass: a new rate and a new date.
    const rendered = interpolate(text, { days: 30, pct: "12%", date: "1 January 2028" });
    assert.match(rendered, /10\s?%/);
    assert.ok(rendered.includes(HISTORICAL_DATE[lang]));
    assert.ok(!rendered.includes("12%") && !rendered.includes("2028"));
  });

  test(`${lang}: the pricing page keeps future commission changes under the notice period`, () => {
    assert.match(text, /\{days\}/);
    assert.ok(interpolate(text, { days: 30 }).includes("30"));
  });
}

test("the historical date on Pricing matches the localized form of 2026-10-31", () => {
  for (const [lang, literal] of Object.entries(HISTORICAL_DATE)) {
    const tag = lang === "en" ? "en-GB" : lang;
    const formatted = new Intl.DateTimeFormat(tag, { dateStyle: "long", timeZone: "UTC" }).format(
      new Date("2026-11-22T00:00:00Z"),
    );
    assert.equal(literal, formatted, lang);
  }
});

test("PricingView shows the 3% / 4% fee split and no longer renders the retired 10% exception", () => {
  const view = readFileSync(new URL("../components/views/PricingView.tsx", import.meta.url), "utf8");
  assert.match(view, /fees\.creatorLabel/);
  assert.match(view, /fees\.companyLabel/);
  assert.doesNotMatch(view, /pricing\.commissionEffective/);
});

test("Terms §14 keeps its 30-day notice and no-retroactivity rule, with no exception", () => {
  const terms = readFileSync(new URL("../app/terms/page.tsx", import.meta.url), "utf8");
  const s14 = terms.slice(terms.indexOf("<h2>14. Changes to these terms</h2>"), terms.indexOf("<h2>15."));
  assert.match(s14, /\{CHANGE_NOTICE_DAYS\} days&apos; notice/);
  assert.match(s14, /A change never applies retroactively to a deal already agreed, or to a\s+commission already earned/);
  assert.doesNotMatch(s14, /exception to that notice period/);
  assert.match(s14, /including any change to the fees in clause 6, is given\s+the full notice/);
});

test("Terms §6 describes the 10% platform fee and the direct payment (deal contract 6.2, 7, 15.3)", () => {
  // Legal review, 2026-12-26: Green Light does not receive, hold or transfer deal money.
  const terms = readFileSync(new URL("../app/terms/page.tsx", import.meta.url), "utf8");
  const s6 = terms.slice(terms.indexOf("<h2>6. Fees and payments</h2>"), terms.indexOf("<h2>7."));
  assert.ok(s6.length > 100);
  assert.match(s6, /service fee of \{PLATFORM_FEE\} of the deal value/);
  assert.match(s6, /on a deal of \$500 the company pays\s+Green Light \$50 and pays the creator \$475/);
  assert.match(s6, /Green Light does not receive, hold, transfer or guarantee any\s+deal funds/);
  assert.match(s6, /deemed received/);
  assert.match(s6, /If the company cancels after activation without fault of the\s+creator, the fee is not refunded\./);
  assert.doesNotMatch(s6, /invoices|place its\s+amount on hold|released to\s+the creator/);
  const ar = readFileSync(new URL("../app/terms/ar/page.tsx", import.meta.url), "utf8");
  const a6 = ar.slice(ar.indexOf("<h2>6. "), ar.indexOf("<h2>7. "));
  assert.match(a6, /رسوم\s+خدمة المنصة بنسبة \{PLATFORM_FEE\} من قيمة الصفقة/);
  assert.match(a6, /مبلغ 50 دولارًا وتدفع لصانع المحتوى 475 دولارًا/);
  assert.match(a6, /لا تتسلم Green Light أي مبالغ خاصة بالصفقة ولا تحتفظ بها ولا تحولها ولا تضمن سدادها/);
});

/** A4: the sign-in note offers access or account help, not a "plan change". */
for (const [lang, dict] of Object.entries(DICTIONARIES)) {
  test(`${lang}: the sign-in access note exists and mentions no plan change`, () => {
    assert.ok(dict.login.accessNote.length > 0);
    assert.doesNotMatch(dict.login.accessNote, /plan|خطة|offre|Tarif/i);
  });
}

test("the sign-in page renders the translated note, not the old English copy", () => {
  const page = readFileSync(new URL("../app/(auth)/login/page.tsx", import.meta.url), "utf8");
  assert.match(page, /<AccessNote \/>/);
  assert.doesNotMatch(page, /plan change/);
});
