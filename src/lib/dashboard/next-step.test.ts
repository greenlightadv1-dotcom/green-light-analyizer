import { strict as assert } from "node:assert";
import { test } from "node:test";
import { nextStep } from "./next-step.ts";

const base = { profileIncomplete: false, channelConnected: true, dealCount: 3, newDealCount: 0 };
test("priority order", () => {
  assert.equal(nextStep({ ...base, profileIncomplete: true, newDealCount: 2 }).kind, "profile");
  assert.deepEqual(nextStep({ ...base, newDealCount: 2 }), { kind: "inbox", count: 2 });
  assert.equal(nextStep({ ...base, channelConnected: false }).kind, "channel");
  assert.equal(nextStep({ ...base, dealCount: 0 }).kind, "forward");
  assert.equal(nextStep(base).kind, "done");
});
