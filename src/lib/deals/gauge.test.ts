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

test("the dial points at the middle for a fair offer and stays on the dial", async () => {
  const { needleAngle, counterZone } = await import("./gauge.ts");
  assert.equal(needleAngle(500, 500), 0);
  assert.equal(needleAngle(250, 500), -45);
  assert.equal(needleAngle(750, 500), 90);
  assert.equal(needleAngle(5000, 500), 90);
  assert.equal(needleAngle(0, 500), -90);
  assert.equal(counterZone(400, 500), "below");
  assert.equal(counterZone(520, 500), "fair");
  assert.equal(counterZone(600, 500), "above");
});
