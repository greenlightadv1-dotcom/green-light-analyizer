import { strict as assert } from "node:assert";
import { test } from "node:test";

import { browserHasPasskeys, passkeyProblem, passkeysEnabled } from "./passkeys.ts";

test("passkeys show only when switched on", () => {
  assert.equal(passkeysEnabled("on"), true);
  assert.equal(passkeysEnabled(" ON "), true);
  for (const v of [undefined, "", "off", "1", "true"]) assert.equal(passkeysEnabled(v), false);
});

test("server and browser errors map to a plain message", () => {
  assert.equal(passkeyProblem({ code: "passkey_disabled" }), "disabled");
  assert.equal(passkeyProblem({ code: "webauthn_credential_exists" }), "exists");
  assert.equal(passkeyProblem({ name: "InvalidStateError" }), "exists");
  assert.equal(passkeyProblem({ code: "webauthn_credential_not_found" }), "unknownKey");
  assert.equal(passkeyProblem({ code: "webauthn_challenge_expired" }), "expired");
  assert.equal(passkeyProblem({ code: "too_many_passkeys" }), "tooMany");
  assert.equal(passkeyProblem({ code: "user_banned" }), "blocked");
  assert.equal(passkeyProblem({ name: "NotAllowedError", message: "The operation either timed out or was not allowed." }), "cancelled");
  assert.equal(passkeyProblem({ code: "ERROR_CEREMONY_ABORTED" }), "cancelled");
  assert.equal(passkeyProblem({ name: "NotSupportedError" }), "unsupported");
  assert.equal(passkeyProblem({ message: "Server said: something odd" }), "failed");
  assert.equal(passkeyProblem(null), "failed");
});

test("WebAuthn support needs the API and a secure page", () => {
  assert.equal(browserHasPasskeys(undefined), false);
  assert.equal(browserHasPasskeys({}), false);
  assert.equal(browserHasPasskeys({ PublicKeyCredential: function () {}, isSecureContext: true }), true);
  assert.equal(browserHasPasskeys({ PublicKeyCredential: function () {}, isSecureContext: false }), false);
});
