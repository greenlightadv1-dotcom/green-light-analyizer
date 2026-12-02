import { strict as assert } from "node:assert";
import { test } from "node:test";
import { bandFromScore } from "./trust-score.ts";

test("band follows the score", () => {
  assert.equal(bandFromScore(39), "low");
  assert.equal(bandFromScore(40), "medium");
  assert.equal(bandFromScore(70), "high");
});

import { stableTrustScore } from "./trust-score.ts";
test("the same facts give the same score whatever the model says", () => {
  const free = { isFreeEmail: true, isKnown: false, flagged: false };
  for (const raw of [30, 52, 45, 35, 90]) assert.equal(stableTrustScore(raw, free), 40);
  assert.equal(stableTrustScore(90, { ...free, flagged: true }), 10);
  assert.equal(stableTrustScore(95, { isFreeEmail: false, isKnown: false, flagged: false }), 50);
  assert.equal(stableTrustScore(73, { isFreeEmail: false, isKnown: true, flagged: false }), 75);
});
