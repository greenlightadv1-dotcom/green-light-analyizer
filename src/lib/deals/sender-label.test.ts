import { strict as assert } from "node:assert";
import { test } from "node:test";
import { matchesSearch, senderLabel } from "./sender-label.ts";

test("brand from a company domain", () => {
  assert.equal(senderLabel("deals@acme-games.com"), "Acme Games");
  assert.equal(senderLabel("hi@news.example.co.uk".replace("news.", "")), "Example");
});
test("free mail keeps the address", () => {
  assert.equal(senderLabel("someone@gmail.com"), "someone@gmail.com");
  assert.equal(senderLabel("notanemail"), "notanemail");
});
test("search matches brand or address", () => {
  assert.ok(matchesSearch({ sender_email: "deals@acme-games.com" }, "acme"));
  assert.ok(matchesSearch({ sender_email: "deals@acme-games.com" }, ""));
  assert.ok(!matchesSearch({ sender_email: "deals@acme-games.com" }, "zzz"));
});
