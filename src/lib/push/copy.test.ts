import { test } from "node:test";
import assert from "node:assert/strict";
import { dealStatusCopy, forwardingConfirmationCopy, newDealCopy, pushLang } from "./copy.ts";

test("pushLang picks Arabic for arabic language values, English otherwise", () => {
  assert.equal(pushLang("ar"), "ar");
  assert.equal(pushLang("Arabic"), "ar");
  assert.equal(pushLang("العربية"), "ar");
  assert.equal(pushLang("en"), "en");
  assert.equal(pushLang("French"), "en");
  assert.equal(pushLang(null), "en");
  assert.equal(pushLang(undefined), "en");
});

test("copy builders return non-empty title and body in both languages", () => {
  for (const lang of ["ar", "en"] as const) {
    const d = newDealCopy(lang);
    assert.ok(d.title.length > 0 && d.body.length > 0);
    const f = forwardingConfirmationCopy(lang);
    assert.ok(f.title.length > 0 && f.body.length > 0);
    const s = dealStatusCopy(lang, "agreed");
    assert.ok(s.title.length > 0 && s.body.length > 0);
  }
});

test("an unknown deal status falls back to the generic update line", () => {
  assert.equal(dealStatusCopy("en", "something_else").body, dealStatusCopy("en", "new").body);
});
