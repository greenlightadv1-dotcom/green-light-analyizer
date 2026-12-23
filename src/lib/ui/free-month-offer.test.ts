import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FREE_MONTH_STORAGE_KEY,
  readFreeMonthOutcome,
  saveFreeMonthOutcome,
  shouldShowFreeMonthOffer,
} from "./free-month-offer.ts";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

test("shows for a new visitor, not after an answer", () => {
  assert.equal(shouldShowFreeMonthOffer(null), true);
  assert.equal(shouldShowFreeMonthOffer(undefined), true);
  assert.equal(shouldShowFreeMonthOffer("garbage"), true);
  assert.equal(shouldShowFreeMonthOffer("skipped"), false);
  assert.equal(shouldShowFreeMonthOffer("applied"), false);
});

test("Skip is remembered under the versioned key", () => {
  const s = memoryStorage();
  assert.equal(shouldShowFreeMonthOffer(readFreeMonthOutcome(s)), true);
  saveFreeMonthOutcome(s, "skipped");
  assert.equal(s.getItem(FREE_MONTH_STORAGE_KEY), "skipped");
  assert.equal(shouldShowFreeMonthOffer(readFreeMonthOutcome(s)), false);
});

test("storage that throws never breaks the page", () => {
  const broken = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  assert.equal(readFreeMonthOutcome(broken), null);
  assert.doesNotThrow(() => saveFreeMonthOutcome(broken, "applied"));
  assert.equal(readFreeMonthOutcome(null), null);
});

test("the offer cookie and account marker", async () => {
  const m = await import("./free-month-offer.ts");
  assert.match(m.freeMonthOfferCookie(true), /^gl_offer=free_month_v1; Path=\/; Max-Age=2592000; SameSite=None; Secure$/);
  assert.match(m.freeMonthOfferCookie(false), /SameSite=Lax$/);
  assert.equal(m.isFreeMonthOfferCookie("free_month_v1"), true);
  assert.equal(m.isFreeMonthOfferCookie("yes"), false);
  assert.equal(m.isFreeMonthOfferCookie(undefined), false);
  assert.equal(m.cameFromFreeMonthOffer({ offer: "free_month_v1", provider: "email" }), true);
  assert.equal(m.cameFromFreeMonthOffer({ federated: { google: "x" } }), false);
  assert.equal(m.cameFromFreeMonthOffer(null), false);
  assert.equal(m.cameFromFreeMonthOffer("free_month_v1"), false);
});
