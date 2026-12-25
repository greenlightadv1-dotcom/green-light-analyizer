import { strict as assert } from "node:assert";
import { test } from "node:test";

import { recoveryCodesFileText } from "./recovery-codes-file.ts";
import { generateRecoveryCode, generateRecoveryCodes, hashRecoveryCode, normalizeRecoveryCode, RECOVERY_CODE_COUNT, recoveryHashesMatch } from "./recovery-codes.ts";

test("codes are two groups of five with no look-alike characters", () => {
  for (let i = 0; i < 200; i++) {
    const c = generateRecoveryCode();
    assert.match(c, /^[A-HJKMNP-Z2-9]{5}-[A-HJKMNP-Z2-9]{5}$/);
  }
  const set = generateRecoveryCodes();
  assert.equal(set.length, RECOVERY_CODE_COUNT);
  assert.equal(new Set(set).size, RECOVERY_CODE_COUNT);
});

test("typing is forgiving but only real codes pass", () => {
  assert.equal(normalizeRecoveryCode("k7mqx-3hpra"), "K7MQX3HPRA");
  assert.equal(normalizeRecoveryCode(" K7MQX 3HPRA "), "K7MQX3HPRA");
  assert.equal(normalizeRecoveryCode("K7MQX3HPRA"), "K7MQX3HPRA");
  assert.equal(normalizeRecoveryCode("K7MQX-3HPR"), null, "too short");
  assert.equal(normalizeRecoveryCode("K7MQX-3HPR0"), null, "0 is not in the alphabet");
  assert.equal(normalizeRecoveryCode("123456"), null, "an authenticator code is not a recovery code");
  assert.equal(normalizeRecoveryCode(42), null);
});

test("a hash is bound to its account and key", () => {
  const a = hashRecoveryCode("K7MQX3HPRA", "user-1", "k");
  assert.equal(recoveryHashesMatch(a, hashRecoveryCode("K7MQX3HPRA", "user-1", "k")), true);
  assert.equal(recoveryHashesMatch(a, hashRecoveryCode("K7MQX3HPRA", "user-2", "k")), false);
  assert.equal(recoveryHashesMatch(a, hashRecoveryCode("K7MQX3HPRA", "user-1", "other")), false);
  assert.equal(recoveryHashesMatch(a, ""), false);
});

test("the downloaded file lists every code", () => {
  const codes = ["AAAAA-BBBBB", "CCCCC-DDDDD"];
  const text = recoveryCodesFileText(codes, new Date("2026-12-22T00:00:00Z"));
  assert.match(text, /2026-12-22/);
  for (const c of codes) assert.ok(text.includes(c));
});
