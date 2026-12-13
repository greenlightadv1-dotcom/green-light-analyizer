import { strict as assert } from "node:assert";
import { test } from "node:test";

import { dealHarm, isHarmfulListItem } from "./harm.ts";

const security = (over: Record<string, unknown> = {}) => ({
  domain: "brand.example",
  safeBrowsing: { flagged: false, threatTypes: [] },
  whois: null,
  trustScore: 60,
  reasons: [],
  ...over,
});

test("a sponsor judged 'avoid' is harmful, with the reasons the creator can read", () => {
  const harm = dealHarm({
    ai_evaluation: "red",
    security_check: security({
      sponsorVerdict: {
        verdict: "avoid",
        reasons: [
          { code: "upfront_fee", weight: "avoid", detail: "asks you to pay a fee" },
          { code: "new_domain", weight: "verify", detail: "domain is new" },
        ],
      },
    }),
  });
  assert.deepEqual(harm, { level: "harmful", reasons: ["upfront_fee"] });
});

test("a Safe Browsing hit is harmful even without a verdict", () => {
  const harm = dealHarm({ ai_evaluation: "yellow", security_check: security({ safeBrowsing: { flagged: true, threatTypes: ["SOCIAL_ENGINEERING"] } }) });
  assert.deepEqual(harm, { level: "harmful", reasons: ["lookup_flagged"] });
});

test("a red rating with no hard signal is a caution, not 'harmful'", () => {
  assert.deepEqual(dealHarm({ ai_evaluation: "red", security_check: security() }), { level: "caution", reasons: ["high_risk"] });
  assert.deepEqual(dealHarm({ ai_evaluation: "red", security_check: null }), { level: "caution", reasons: ["high_risk"] });
});

test("a clean or merely unverified deal shows no warning", () => {
  assert.equal(dealHarm({ ai_evaluation: "green", security_check: security() }), null);
  assert.equal(
    dealHarm({ ai_evaluation: "yellow", security_check: security({ sponsorVerdict: { verdict: "needs_verification", reasons: [{ code: "no_proof", weight: "verify", detail: "x" }] } }) }),
    null,
  );
  assert.equal(dealHarm({ ai_evaluation: null, security_check: "not an object" }), null);
});

test("an unknown 'avoid' code still makes the deal harmful, without an untranslated line", () => {
  const harm = dealHarm({ ai_evaluation: "red", security_check: security({ sponsorVerdict: { verdict: "avoid", reasons: [{ code: "future_rule", weight: "avoid", detail: "x" }] } }) });
  assert.deepEqual(harm, { level: "harmful", reasons: [] });
});

test("list rows use the precomputed flag when the query sent one", () => {
  assert.equal(isHarmfulListItem({ ai_evaluation: "green", harmful: true }), true);
  assert.equal(isHarmfulListItem({ ai_evaluation: "red", harmful: false }), false);
  assert.equal(isHarmfulListItem({ ai_evaluation: "red", security_check: security({ safeBrowsing: { flagged: true, threatTypes: [] } }) }), true);
});
