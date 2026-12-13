import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { aalFromAccessToken, federatedMark, hasVerifiedFactor, isFederatedSession, needsSecondFactor, secondFactorExempt, sessionIdFromAccessToken, TWO_FACTOR_PATH } from "./session-guards.ts";

const jwt = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

test("session id and assurance level are read from a verified token", () => {
  assert.equal(sessionIdFromAccessToken(jwt({ session_id: "abc" })), "abc");
  assert.equal(aalFromAccessToken(jwt({ aal: "aal2" })), "aal2");
  for (const t of [null, "", "x", jwt({ aal: "aal3" }), jwt({})]) {
    assert.equal(aalFromAccessToken(t), null);
    assert.equal(sessionIdFromAccessToken(t), null);
  }
});

test("the federated marker matches only its own session and key", async () => {
  const token = jwt({ session_id: "s-1" });
  const mark = await federatedMark("s-1", "k");
  assert.equal(await isFederatedSession(mark, token, "k"), true);
  assert.equal(await isFederatedSession(mark, jwt({ session_id: "s-2" }), "k"), false, "another session (e.g. a recovery link)");
  assert.equal(await isFederatedSession(mark, token, "other"), false);
  assert.equal(await isFederatedSession(`${mark}x`, token, "k"), false);
  assert.equal(await isFederatedSession(undefined, token, "k"), false);
  assert.equal(await isFederatedSession(mark, token, undefined), false);
});

test("two-factor is due only for a verified factor without aal2", () => {
  const verified = [{ status: "verified", factor_type: "totp" }];
  assert.equal(needsSecondFactor(verified, "aal1"), true);
  assert.equal(needsSecondFactor(verified, null), true);
  assert.equal(needsSecondFactor(verified, "aal2"), false);
  assert.equal(needsSecondFactor([{ status: "unverified" }], "aal1"), false, "an abandoned setup never locks anyone out");
  assert.equal(needsSecondFactor(undefined, "aal1"), false);
  assert.equal(hasVerifiedFactor([]), false);
  assert.equal(secondFactorExempt(TWO_FACTOR_PATH), true);
  assert.equal(secondFactorExempt("/auth/signout"), true);
  assert.equal(secondFactorExempt("/dashboard"), false);
});

test("the proxy applies both guards", () => {
  const src = readFileSync(new URL("../supabase/session.ts", import.meta.url), "utf8");
  assert.match(src, /isFederatedSession\(request\.cookies\.get\(FEDERATED_MARK_COOKIE\)/);
  assert.match(src, /needsSecondFactor\(user\.factors, aalFromAccessToken\(token\)\)/);
  assert.match(src, /two_factor_required/);
});
