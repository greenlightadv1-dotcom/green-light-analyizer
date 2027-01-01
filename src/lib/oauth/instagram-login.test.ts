import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildInstagramAuthorizeUrl,
  hasBasicPermission,
  instagramErrorReason,
  parseLongTokenResponse,
  parseMeResponse,
  parseShortTokenResponse,
  shouldRefresh,
} from "./instagram-login.ts";

test("the authorize URL goes to instagram.com with the Instagram Login scopes, never Facebook", () => {
  const url = new URL(buildInstagramAuthorizeUrl({ appId: "123", redirectUri: "https://app.test/api/oauth/instagram/callback", state: "s1" }));
  assert.equal(url.origin + url.pathname, "https://www.instagram.com/oauth/authorize");
  assert.equal(url.searchParams.get("client_id"), "123");
  assert.equal(url.searchParams.get("redirect_uri"), "https://app.test/api/oauth/instagram/callback");
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("state"), "s1");
  assert.equal(url.searchParams.get("scope"), "instagram_business_basic,instagram_business_manage_insights");
  assert.ok(!url.toString().includes("pages_"), "no Facebook Page permission is asked for");
});

test("the code exchange answer is read wrapped in data[] (as documented) or flat", () => {
  assert.deepEqual(
    parseShortTokenResponse({ data: [{ access_token: "a", user_id: "17841", permissions: "instagram_business_basic,instagram_business_manage_insights" }] }),
    { accessToken: "a", userId: "17841", permissions: ["instagram_business_basic", "instagram_business_manage_insights"] },
  );
  assert.deepEqual(parseShortTokenResponse({ access_token: "b", user_id: 42, permissions: ["instagram_business_basic"] }), {
    accessToken: "b",
    userId: "42",
    permissions: ["instagram_business_basic"],
  });
  assert.equal(parseShortTokenResponse({ error_type: "OAuthException", code: 400 }), null);
  assert.equal(parseShortTokenResponse(null), null);
});

test("long-lived and refreshed tokens keep their real expiry", () => {
  assert.deepEqual(parseLongTokenResponse({ access_token: "L", token_type: "bearer", expires_in: 5183944 }), {
    accessToken: "L",
    expiresIn: 5183944,
  });
  assert.deepEqual(parseLongTokenResponse({ access_token: "L" }), { accessToken: "L", expiresIn: null });
  assert.equal(parseLongTokenResponse({ error: { message: "x" } }), null);
});

test("/me gives the professional account id, flat or wrapped", () => {
  assert.deepEqual(parseMeResponse({ user_id: "178", username: "maya", account_type: "MEDIA_CREATOR", id: "app-scoped" }), {
    userId: "178",
    username: "maya",
    accountType: "MEDIA_CREATOR",
  });
  assert.deepEqual(parseMeResponse({ data: [{ user_id: "9", username: "x" }] }), { userId: "9", username: "x", accountType: null });
  assert.equal(parseMeResponse({ error: {} }), null);
});

test("the basic permission is required when Instagram lists what was granted", () => {
  assert.equal(hasBasicPermission(["instagram_business_basic"]), true);
  assert.equal(hasBasicPermission(["instagram_business_manage_insights"]), false);
  assert.equal(hasBasicPermission([]), true);
});

test("a token is refreshed only in its last 10 days, while valid and at least a day old", () => {
  const now = new Date("2027-01-10T00:00:00Z");
  const day = 24 * 60 * 60 * 1000;
  const at = (ms: number) => new Date(now.getTime() + ms);
  assert.equal(shouldRefresh({ expiresAt: at(5 * day), updatedAt: at(-50 * day), now }), true);
  assert.equal(shouldRefresh({ expiresAt: at(30 * day), updatedAt: at(-30 * day), now }), false);
  assert.equal(shouldRefresh({ expiresAt: at(-1), updatedAt: at(-60 * day), now }), false);
  assert.equal(shouldRefresh({ expiresAt: at(5 * day), updatedAt: at(-2 * 60 * 60 * 1000), now }), false);
  assert.equal(shouldRefresh({ expiresAt: at(5 * day), updatedAt: null, now }), true);
});

test("error reasons for the logs come from Instagram's own fields, cut short", () => {
  assert.equal(
    instagramErrorReason({ error_type: "OAuthException", code: 400, error_message: "Invalid redirect_uri" }),
    "OAuthException:400 Invalid redirect_uri",
  );
  assert.equal(
    instagramErrorReason({ error: { type: "IGApiException", code: 190, message: "Token expired" } }),
    "IGApiException:190 Token expired",
  );
  assert.equal(instagramErrorReason("nope"), null);
  assert.equal(instagramErrorReason({}), null);
});
