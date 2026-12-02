import { test } from "node:test";
import assert from "node:assert/strict";
import { buildVerificationReply } from "./verification-reply.ts";

test("English reply names the brand and asks for official proof, no figures", () => {
  const t = buildVerificationReply({ creatorName: "Bepo", claimedBrand: "Razer", offerText: "Razer wants to sponsor you" });
  assert.match(t, /represent Razer/);
  assert.match(t, /official email/);
  assert.doesNotMatch(t, /\$\s?\d|usd/i);
});

test("Arabic offers get an Arabic reply", () => {
  const t = buildVerificationReply({ creatorName: "بيبو", offerText: "عايز اعمل اعلان" });
  assert.match(t, /هوية الجهة/);
});
