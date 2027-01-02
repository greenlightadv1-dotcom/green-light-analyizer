import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { FREE_EMAIL_OFFERS_PER_DAY, FREE_MANUAL_ANALYSES_PER_DAY, PAID_TOOL_PATHS, isPaidToolPath, paidToolOf } from "./billing/free-tier.ts";
import { NAV } from "../components/dashboard/nav.ts";

/** The free analyzer and the subscription for the daily content tools (owner decision, 2027-01-02). */

test("only the daily content tools are paid", () => {
  for (const p of ["/g-room", "/content-plan", "/content-plan/2027-01-05", "/content", "/my-style", "/preview/g-room"]) assert.ok(isPaidToolPath(p), p);
  for (const p of ["/analyzer", "/inbox", "/inbox/x", "/media-kit", "/collaborations", "/opportunities", "/dashboard", "/settings", "/subscription", "/content-ideas", "/wallet"]) {
    assert.equal(isPaidToolPath(p), false, p);
  }
  assert.equal(paidToolOf("/content-plan/2027-01-05"), "/content-plan");
  assert.equal(paidToolOf("/analyzer"), null);
});

test("every paid tool is a creator link in the menu", () => {
  for (const p of PAID_TOOL_PATHS) assert.ok(NAV.some((i) => i.href === p && i.roles.includes("creator")), p);
});

test("the free daily limits are set and below the fair-use ceilings", () => {
  assert.ok(FREE_MANUAL_ANALYSES_PER_DAY > 0 && FREE_MANUAL_ANALYSES_PER_DAY < 50);
  assert.ok(FREE_EMAIL_OFFERS_PER_DAY > 0 && FREE_EMAIL_OFFERS_PER_DAY < 150);
});

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

test("the subscription no longer locks the whole app", () => {
  assert.doesNotMatch(read("./auth.ts"), /redirect\("\/subscribe"\)/);
  assert.doesNotMatch(read("./api-session.ts"), /subscription_inactive/);
  assert.doesNotMatch(read("./email/intake.ts"), /creator subscription is not active/);
});

test("every paid tool page and its server actions check the subscription", () => {
  for (const [file, tool] of [
    ["../app/(app)/g-room/page.tsx", "/g-room"],
    ["../app/(app)/content-plan/page.tsx", "/content-plan"],
    ["../app/(app)/content-plan/[date]/page.tsx", "/content-plan"],
    ["../app/(app)/content/page.tsx", "/content"],
    ["../app/(app)/my-style/page.tsx", "/my-style"],
    ["../app/(app)/g-room/actions.ts", "/g-room"],
    ["../app/(app)/content-plan/actions.ts", "/content-plan"],
    ["../app/(app)/content-plan/news-actions.ts", "/content-plan"],
    ["../app/(app)/content/actions.ts", "/content"],
    ["../app/(app)/settings/style-actions.ts", "/my-style"],
    ["../app/(app)/settings/voice-actions.ts", "/my-style"],
    ["../app/(app)/settings/news-actions.ts", "/my-style"],
  ] as const) {
    assert.ok(read(file).includes(`requireToolUnlocked(profile, "${tool}")`), file);
  }
});

test("the analyzer and the email intake count the free daily limit for creators without a subscription", () => {
  assert.match(read("../app/(app)/analyzer/actions.ts"), /isCreatorLocked\(profile\)[\s\S]{0,120}consumeRateLimit\("ai_analyze_offer_free"/);
  assert.match(read("./email/intake.ts"), /isCreatorLocked\(creator\) && deps\.limit && !\(await deps\.limit\("inbound_offer_free"/);
  const rules = read("./rate-limit.ts");
  assert.match(rules, /\n  ai_analyze_offer_free: \[/);
  assert.match(rules, /\n  inbound_offer_free: \[/);
});
