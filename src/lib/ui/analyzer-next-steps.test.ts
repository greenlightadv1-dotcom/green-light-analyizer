import { strict as assert } from "node:assert";
import { test } from "node:test";
import { nextSteps } from "./analyzer-next-steps.ts";

test("a fair offer: ask G for a reply, set your prices, analyze another", () => {
  assert.deepEqual(nextSteps({ risk: "green", harmful: false, hasCompanyCheck: true }), ["ask_g_reply", "set_prices", "analyze_another"]);
  assert.deepEqual(nextSteps({ risk: "yellow", harmful: false, hasCompanyCheck: false }), ["ask_g_reply", "set_prices", "analyze_another"]);
});

test("a risky offer checks the company first and drops the price step", () => {
  assert.deepEqual(nextSteps({ risk: "red", harmful: false, hasCompanyCheck: true }), ["check_company", "ask_g_reply", "analyze_another"]);
  assert.deepEqual(nextSteps({ risk: "yellow", harmful: true, hasCompanyCheck: true }), ["check_company", "ask_g_reply", "analyze_another"]);
});

test("no company check on the page: no button pointing at it", () => {
  assert.deepEqual(nextSteps({ risk: "red", harmful: false, hasCompanyCheck: false }), ["ask_g_reply", "analyze_another"]);
});
