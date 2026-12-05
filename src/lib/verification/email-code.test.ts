import { strict as assert } from "node:assert";
import { test } from "node:test";
import { codesMatch, generateCode, hashCode, normalizeCode } from "./email-code.ts";

test("codes are six digits", () => {
  for (let i = 0; i < 50; i++) assert.match(generateCode(), /^\d{6}$/);
});

test("normalizeCode accepts spaces and Arabic-Indic digits, rejects the rest", () => {
  assert.equal(normalizeCode("123 456"), "123456");
  assert.equal(normalizeCode("١٢٣٤٥٦"), "123456");
  assert.equal(normalizeCode("12345"), null);
  assert.equal(normalizeCode("abcdef"), null);
});

test("the hash binds profile, email and code", () => {
  const h = hashCode("123456", "p1", "A@x.com", "k");
  assert.ok(codesMatch(h, hashCode("123456", "p1", "a@x.com", "k")));
  assert.ok(!codesMatch(h, hashCode("123457", "p1", "a@x.com", "k")));
  assert.ok(!codesMatch(h, hashCode("123456", "p2", "a@x.com", "k")));
});
