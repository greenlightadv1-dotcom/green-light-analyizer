import { strict as assert } from "node:assert";
import { test } from "node:test";
import { weekDays } from "./week-plan.ts";

test("the week runs Saturday to Friday around today", () => {
  // 2026-12-12 is a Saturday.
  assert.deepEqual(weekDays("2026-12-12"), ["2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
  assert.equal(weekDays("2026-12-18")[0], "2026-12-12");
  assert.equal(weekDays("2026-12-19")[0], "2026-12-19");
  assert.deepEqual(weekDays("nonsense"), []);
});

test("signal facts come only from what was checked or stated", async () => {
  const { signalFacts } = await import("./week-plan.ts");
  const now = Date.parse("2026-12-12T00:00:00Z");
  const base = { company_id: null, offered_amount: null, recommended_price_usd: null, target_countries: null, is_likely_sponsorship: true };
  assert.deepEqual(signalFacts(base, null, now), []);
  const f = signalFacts(
    { ...base, offered_amount: 900, recommended_price_usd: 1300, target_countries: ["EG"] },
    { whois: { createdAt: "2020-06-01T00:00:00Z" }, safeBrowsing: { flagged: false } },
    now,
  );
  assert.deepEqual(f.map((x) => x.key), ["domainOld", "safe", "below", "targets"]);
  assert.equal(f[0].vars?.years, 6);
  assert.equal(f[2].vars?.pct, 31);
  assert.equal(f[2].ok, false);
});
