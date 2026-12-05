import { test } from "node:test";
import assert from "node:assert/strict";
import { explicitDeliverable, extractExplicitPayment } from "./explicit-offer.ts";
import { EXPRESSVPN_STYLE, PERSONAL_AR, PERSONAL_EN, SUNO_STYLE } from "./fixtures/newsletters.ts";

test("payment: only an amount next to payment wording counts", () => {
  assert.equal(extractExplicitPayment("Hi! We can pay $1,500 for a dedicated video."), 1500);
  assert.equal(extractExplicitPayment("Budget $1,500."), 1500);
  assert.equal(extractExplicitPayment(PERSONAL_EN.text), 1200);
  assert.equal(extractExplicitPayment(PERSONAL_AR.text), 800);
});

test("payment: prices, discounts and subscription fees are never taken (Suno and ExpressVPN style)", () => {
  assert.equal(extractExplicitPayment(SUNO_STYLE.text), null);
  assert.equal(extractExplicitPayment(EXPRESSVPN_STYLE.text), null);
  assert.equal(extractExplicitPayment("Get $20 off your first order, a gift worth $50"), null);
  assert.equal(extractExplicitPayment("Starting at $4.54 per month"), null);
});

test("payment: a figure with no payment wording near it is not an offer", () => {
  assert.equal(extractExplicitPayment("Your video reached 1,200,000 views and $300 in ad revenue."), null);
  assert.equal(extractExplicitPayment(""), null);
});

test("payment: a payment word next to a discount word voids the figure", () => {
  assert.equal(extractExplicitPayment("Pay only $9.99 per month after the free trial"), null);
});

test("deliverable: named only when the classifier said so", () => {
  assert.equal(explicitDeliverable("a dedicated video", false), null);
  assert.equal(explicitDeliverable("a dedicated video", true), "video_dedicated");
  assert.equal(explicitDeliverable("a custom piece of content", true), "other");
});
