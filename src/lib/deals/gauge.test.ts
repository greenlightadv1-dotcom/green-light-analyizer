import { strict as assert } from "node:assert";
import { test } from "node:test";
import { offerGauge } from "./gauge.ts";

test("below, fair, above", () => {
  assert.deepEqual(offerGauge(300, 500), { verdict: "below", pct: 40, fill: 60 });
  assert.equal(offerGauge(480, 500)?.verdict, "fair");
  assert.equal(offerGauge(800, 500)?.verdict, "above");
});
test("no verdict without both usable numbers", () => {
  assert.equal(offerGauge(null, 500), null);
  assert.equal(offerGauge(300, 0), null);
  assert.equal(offerGauge(-1, 500), null);
});
