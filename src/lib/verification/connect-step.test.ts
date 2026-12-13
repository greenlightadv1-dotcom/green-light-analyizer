import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { connectNotice, connectStepDone } from "./connect-step.ts";
import { STEPS } from "./rules.ts";

test("the connect step is done with one connection, or when none is offered", () => {
  const opt = { platform: "youtube" as const, startUrl: "/x", connected: false, handle: null };
  assert.equal(connectStepDone({ options: [opt], connected: 0 }), false);
  assert.equal(connectStepDone({ options: [opt], connected: 1 }), true);
  assert.equal(connectStepDone({ options: [], connected: 0 }), true);
});

test("results from the connection routes become notices; anything else is ignored", () => {
  assert.deepEqual(connectNotice({ oauth_connected: "youtube" }), { kind: "done", platform: "youtube" });
  assert.deepEqual(connectNotice({ account_connected: "kick" }), { kind: "done", platform: "kick" });
  assert.deepEqual(connectNotice({ connect_error: "tiktok:taken" }), { kind: "taken", platform: "tiktok" });
  assert.deepEqual(connectNotice({ connect_error: "kick:state" }), { kind: "failed", platform: "kick" });
  assert.deepEqual(connectNotice({ oauth_error: "youtube" }), { kind: "failed", platform: "youtube" });
  assert.equal(connectNotice({ oauth_connected: "<script>" }), null);
  assert.equal(connectNotice({}), null);
});

test("creators connect a platform first, and submission enforces it on the server", () => {
  assert.equal(STEPS.creator_kyc[0].id, "connect");
  const actions = readFileSync(new URL("../../app/verification/actions.ts", import.meta.url), "utf8");
  assert.match(actions, /authFlow\.connect\.required/);
  for (const p of ["api/connect/[platform]/start", "api/connect/[platform]/callback", "api/oauth/[platform]/start", "api/oauth/[platform]/callback"]) {
    const src = readFileSync(new URL(`../../app/${p}/route.ts`, import.meta.url), "utf8");
    assert.match(src, /requireConnectingProfile\(\)/, p);
    assert.doesNotMatch(src, /requireProfile\(\)/, p);
  }
});
