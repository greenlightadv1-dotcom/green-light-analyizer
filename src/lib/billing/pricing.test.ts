import { strict as assert } from "node:assert";
import { test } from "node:test";
import { assessRegion, priceForRegion } from "./pricing.ts";

test("Egypt IP with an Egypt zone is MENA at $7", () => {
  const r = assessRegion("EG", "Africa/Cairo");
  assert.equal(r.region, "mena");
  assert.equal(r.priceUsd, 7);
  assert.equal(r.suspectedVpn, false);
});

test("a US IP with a US zone is international at $12", () => {
  const r = assessRegion("US", "America/New_York");
  assert.equal(r.region, "international");
  assert.equal(r.priceUsd, 12);
  assert.equal(r.suspectedVpn, false);
});

test("Arab IP but a foreign device zone is flagged and charged international", () => {
  const r = assessRegion("EG", "Europe/Berlin");
  assert.equal(r.region, "international");
  assert.equal(r.suspectedVpn, true);
});

test("foreign IP but an Arab device zone is flagged too", () => {
  const r = assessRegion("NL", "Africa/Cairo");
  assert.equal(r.region, "international");
  assert.equal(r.suspectedVpn, true);
});

test("a missing zone or country is not treated as a mismatch", () => {
  assert.equal(assessRegion("EG", null).suspectedVpn, false);
  assert.equal(assessRegion("EG", null).region, "mena");
  assert.equal(assessRegion(null, "Africa/Cairo").region, "international");
  assert.equal(assessRegion(null, "Africa/Cairo").suspectedVpn, false);
  assert.equal(assessRegion("zz1", "Africa/Cairo").ipCountry, null);
});

test("prices", () => {
  assert.equal(priceForRegion("mena"), 7);
  assert.equal(priceForRegion("international"), 12);
});
