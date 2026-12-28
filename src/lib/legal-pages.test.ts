import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DSR_RESPONSE_WORKING_DAYS } from "./constants/legal.ts";

/**
 * The Terms and the Privacy Policy are published in English and Arabic
 * (legal review, 2026-12-26). The Arabic pages are written out in full, so
 * these checks keep the two languages lined up section for section and pin
 * the points the review asked for.
 */
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const sections = (src: string) => [...src.matchAll(/<h2>([0-9]+[a-zأبج]?)\./g)].map((m) => m[1].replace("أ", "a").replace("ب", "b").replace("ج", "c"));

for (const doc of ["terms", "privacy"] as const) {
  test(`${doc}: the Arabic page has the same numbered sections as the English one`, () => {
    const en = sections(read(`app/${doc}/page.tsx`));
    const ar = sections(read(`app/${doc}/ar/page.tsx`));
    assert.ok(en.length > 10, `${doc} has its sections`);
    assert.deepEqual(ar, en);
  });

  test(`${doc}: each language links to the other`, () => {
    assert.match(read(`app/${doc}/page.tsx`), new RegExp(`otherHref="/${doc}/ar"`));
    const ar = read(`app/${doc}/ar/page.tsx`);
    assert.match(ar, new RegExp(`otherHref="/${doc}"`));
    assert.match(ar, /lang="ar"/);
  });
}

test("the Terms say which language governs, in both languages", () => {
  assert.match(read("app/terms/page.tsx"), /the Arabic text governs; for all other users the English\s+text governs/);
  assert.match(read("app/terms/ar/page.tsx"), /يكون النص العربي هو الحاكم/);
  assert.doesNotMatch(read("app/terms/page.tsx"), /Any\s+translation is for convenience/);
});

test("the Terms carry the review's cancellation and refund wording", () => {
  const en = read("app/terms/page.tsx");
  assert.match(en, /<strong>Cancellation and refunds\.<\/strong>/);
  assert.match(en, /withdraw within 14\s+days of activation and we will refund you within 7 days/);
  assert.doesNotMatch(en, /cannot be\s+cancelled or refunded/);
  assert.match(read("app/terms/ar/page.tsx"), /<strong>الإلغاء والاسترداد\.<\/strong>/);
});

test("data requests are answered within 6 working days, in both languages", () => {
  assert.equal(DSR_RESPONSE_WORKING_DAYS, 6);
  assert.match(read("app/privacy/page.tsx"), /within \{DSR_RESPONSE_WORKING_DAYS\} working days/);
  assert.match(read("app/privacy/ar/page.tsx"), /خلال \{DSR_RESPONSE_WORKING_DAYS\} أيام عمل/);
});

test("the Privacy Policy no longer promises the most protective standard everywhere", () => {
  assert.doesNotMatch(read("app/privacy/page.tsx"), /most protective of\s+you/);
});

test("the legal pages are public, so a signed-out visitor and a reviewer can read them", () => {
  const session = read("lib/supabase/session.ts");
  // /terms/ar and /privacy/ar fall under the /terms and /privacy prefixes.
  assert.match(session, /"\/terms", "\/privacy"/);
  assert.match(session, /pathname\.startsWith\(`\$\{p\}\/`\)/);
});

test("sign-up asks for the Terms and the Privacy Policy in two separate boxes", () => {
  const box = read("components/legal/ConsentCheckbox.tsx");
  assert.match(box, /name: CONSENT_FIELD/);
  assert.match(box, /name: PRIVACY_CONSENT_FIELD/);
  for (const p of ["app/get-started/actions.ts", "app/(auth)/accept-terms/actions.ts", "app/activate/actions.ts"]) {
    assert.match(read(p), /bothConsentsTicked\(/, p);
  }
});
