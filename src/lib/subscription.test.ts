import { strict as assert } from "node:assert";
import { test } from "node:test";

import { daysUntil, extendExpiry, firstFreeMonthEnd, isCreatorLocked, isSubscriptionActive } from "./subscription.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
const isoIn = (ms: number) => new Date(Date.now() + ms).toISOString();

test("extendExpiry adds days from now when there is no current expiry", () => {
  const result = extendExpiry(null, 30);
  const expectedMs = Date.now() + 30 * DAY_MS;
  assert.ok(Math.abs(new Date(result).getTime() - expectedMs) < 5000);
});

test("extendExpiry adds days from now when the current expiry already passed", () => {
  const past = isoIn(-10 * DAY_MS);
  const result = extendExpiry(past, 14);
  const expectedMs = Date.now() + 14 * DAY_MS;
  assert.ok(Math.abs(new Date(result).getTime() - expectedMs) < 5000);
});

test("extendExpiry adds to remaining time rather than resetting it", () => {
  // 10 days left, renewed for 30 -> 40 days left, not 30 -- renewing adds
  // paid time, it does not discard time already paid for.
  const current = isoIn(10 * DAY_MS);
  const result = extendExpiry(current, 30);
  const expectedMs = new Date(current).getTime() + 30 * DAY_MS;
  assert.ok(Math.abs(new Date(result).getTime() - expectedMs) < 5000);
});

test("daysUntil rounds up and goes negative once clearly past", () => {
  assert.equal(daysUntil(isoIn(2 * DAY_MS + 1000)), 3);
  assert.equal(daysUntil(isoIn(-DAY_MS - 1000)), -1);
});

test("a subscription is active only while its end date is in the future", () => {
  assert.equal(isSubscriptionActive(null), false);
  assert.equal(isSubscriptionActive(undefined), false);
  assert.equal(isSubscriptionActive("not a date"), false);
  assert.equal(isSubscriptionActive(isoIn(-1000)), false);
  assert.equal(isSubscriptionActive(isoIn(DAY_MS)), true);
});

test("only creators are locked by an inactive subscription", () => {
  assert.equal(isCreatorLocked({ role: "creator", subscription_expires_at: null }), true);
  assert.equal(isCreatorLocked({ role: "creator", subscription_expires_at: isoIn(-DAY_MS) }), true);
  assert.equal(isCreatorLocked({ role: "creator", subscription_expires_at: isoIn(DAY_MS) }), false);
  assert.equal(isCreatorLocked({ role: "company", subscription_expires_at: null }), false);
  assert.equal(isCreatorLocked({ role: "admin", subscription_expires_at: null }), false);
});

test("firstFreeMonthEnd: an approved creator with no subscription gets 30 days, and is then unlocked", () => {
  const now = Date.UTC(2026, 11, 23);
  const end = firstFreeMonthEnd({ role: "creator", subscription_expires_at: null }, 1, now);
  assert.equal(end, new Date(now + 30 * DAY_MS).toISOString());
  assert.equal(isCreatorLocked({ role: "creator", subscription_expires_at: end }, now), false);
});

test("firstFreeMonthEnd: never for a company, an admin, or an account that already had a subscription", () => {
  const now = Date.UTC(2026, 11, 23);
  assert.equal(firstFreeMonthEnd({ role: "company", subscription_expires_at: null }, 1, now), null);
  assert.equal(firstFreeMonthEnd({ role: "admin", subscription_expires_at: null }, 1, now), null);
  // An ended subscription is still "had one": the free month is once per account.
  assert.equal(firstFreeMonthEnd({ role: "creator", subscription_expires_at: new Date(now - DAY_MS).toISOString() }, 1, now), null);
  assert.equal(firstFreeMonthEnd({ role: "creator", subscription_expires_at: new Date(now + DAY_MS).toISOString() }, 1, now), null);
  assert.equal(firstFreeMonthEnd({ role: "creator", subscription_expires_at: null }, 0, now), null);
});
