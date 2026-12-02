import { strict as assert } from "node:assert";
import { test } from "node:test";
import { localeFromLanguage } from "./locale-from-language.ts";

test("maps a creator's channel language to a site language", () => {
  assert.equal(localeFromLanguage("ar"), "ar");
  assert.equal(localeFromLanguage("Arabic"), "ar");
  assert.equal(localeFromLanguage("العربية"), "ar");
  assert.equal(localeFromLanguage("en"), "en");
  assert.equal(localeFromLanguage(null), "en");
});
