import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NEVER_EXPIRES_SECONDS,
  buildUnifiedLoginUrl,
  expiresInSeconds,
  graphErrorReason,
  parseAssignedAccounts,
  parseUnifiedTokenResponse,
} from "./instagram-unified.ts";

test("the login URL carries the configuration, not a scope list, and offers Instagram sign-in", () => {
  const url = new URL(
    buildUnifiedLoginUrl({
      appId: "1758",
      configId: "cfg9",
      redirectUri: "https://greenlightadvs.com/api/oauth/instagram/callback",
      state: "s1",
    }),
  );
  assert.equal(url.origin + url.pathname, "https://www.facebook.com/dialog/oauth");
  assert.equal(url.searchParams.get("client_id"), "1758");
  assert.equal(url.searchParams.get("config_id"), "cfg9");
  assert.equal(url.searchParams.get("redirect_uri"), "https://greenlightadvs.com/api/oauth/instagram/callback");
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("state"), "s1");
  assert.equal(url.searchParams.get("prompt"), "login");
  assert.equal(url.searchParams.get("override_default_response_type"), "true");
  assert.equal(url.searchParams.get("scope"), null, "the configuration decides the permissions");
});

test("the code exchange gives a system-user token; no expiry means the configuration's Never", () => {
  assert.deepEqual(parseUnifiedTokenResponse({ access_token: "EAA", token_type: "bearer" }), {
    accessToken: "EAA",
    expiresIn: null,
  });
  assert.deepEqual(parseUnifiedTokenResponse({ access_token: "EAA", expires_in: 5184000 }), {
    accessToken: "EAA",
    expiresIn: 5184000,
  });
  assert.equal(parseUnifiedTokenResponse({ error: { message: "bad code" } }), null);
  assert.equal(parseUnifiedTokenResponse(null), null);
  assert.equal(expiresInSeconds({ accessToken: "x", expiresIn: null }), NEVER_EXPIRES_SECONDS);
  assert.equal(expiresInSeconds({ accessToken: "x", expiresIn: 60 }), 60);
});

test("shared Instagram accounts are read from assigned_instagram_accounts", () => {
  assert.deepEqual(
    parseAssignedAccounts({
      data: [
        { id: "17841400000000001", username: "maya" },
        { id: 17841400000000002 },
        { id: "not-an-id" },
        null,
      ],
      paging: { cursors: {} },
    }),
    [
      { id: "17841400000000001", username: "maya" },
      { id: String(17841400000000002), username: null },
    ],
  );
  assert.deepEqual(parseAssignedAccounts({ data: [] }), []);
  assert.deepEqual(parseAssignedAccounts({ error: {} }), []);
});

test("error reasons for the logs come from Meta's own fields, cut short", () => {
  assert.equal(
    graphErrorReason({ error: { type: "OAuthException", code: 100, error_subcode: 36007, message: "Invalid redirect_uri" } }),
    "OAuthException:100:36007 Invalid redirect_uri",
  );
  assert.equal(
    graphErrorReason({ error: { code: 10, message: "Access is denied because the instagram account type is not business or creator." } }),
    "10 Access is denied because the instagram account type is not business or creator.",
  );
  assert.equal(graphErrorReason("x"), null);
  assert.equal(graphErrorReason({}), null);
});
