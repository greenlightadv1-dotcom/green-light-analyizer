import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Source-level guards on the daily idea cron (the route itself needs the
 * database and Next, so it is checked the way marketplace-guards.test.ts checks
 * its routes): the hard rule is that nothing is sent without a linked channel,
 * a valid token and a profile, and that no generic idea can come back.
 */
const route = readFileSync(new URL("../../app/api/cron/daily-content-suggestions/route.ts", import.meta.url), "utf8");

test("the cron has no generic fallback and imports none", () => {
  assert.ok(!/fallback/i.test(route.replace(/no generic fallback/gi, "")));
  assert.ok(!route.includes("generateContentIdea"));
});

test("every skip reason is logged and counted", () => {
  for (const reason of ["no_connection", "token_invalid", "no_kit", "no_profile", "already_sent", "ai_unavailable", "validation_failed", "budget"]) {
    assert.ok(route.includes(`"${reason}"`), reason);
  }
  assert.ok(route.includes("cron.daily_suggestion_skipped"));
});

test("eligibility is checked in order, before any AI call and before any push", () => {
  const at = (s: string) => {
    const i = route.indexOf(s);
    assert.ok(i >= 0, s);
    return i;
  };
  const order = [
    'skip(creatorId, "no_connection")',
    "getValidAccessToken(creatorId)",
    'skip(creatorId, "no_profile")',
    "generateDailyIdea(",
    "pushToProfile(",
  ].map(at);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  // The only code path that reaches the push is after a successful outcome.
  assert.ok(at("if (!outcome.ok)") < at("pushToProfile("));
});
