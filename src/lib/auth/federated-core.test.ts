import { strict as assert } from "node:assert";
import { generateKeyPairSync, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { JOURNEYS } from "../access-requests.ts";
import {
  appleAuthorizeUrl,
  appleClientSecret,
  appleNameFromPost,
  checkIdToken,
  enabledProviders,
  googleAuthorizeUrl,
  nonceMatches,
  readFederatedState,
  safeNext,
  signFederatedState,
  SIGNUP_JOURNEYS,
  type FederatedState,
} from "./federated-core.ts";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const SECRET = "test-secret";
const NOW = 1_800_000_000_000;
const state = (over: Partial<FederatedState> = {}): FederatedState => ({ p: "google", i: "signin", n: "/dashboard", nonce: "n".repeat(24), ts: NOW, ...over });

test("sign-up journeys mirror Get Started's", () => {
  assert.deepEqual([...SIGNUP_JOURNEYS], [...JOURNEYS]);
});

test("a provider shows only when listed and fully configured", () => {
  const google = { GOOGLE_OAUTH_CLIENT_ID: "id", GOOGLE_OAUTH_CLIENT_SECRET: "s", NEXT_PUBLIC_APP_URL: "https://x" };
  assert.deepEqual(enabledProviders(google), [], "not listed: hidden, so nothing shows before the redirect address is registered");
  assert.deepEqual(enabledProviders({ ...google, AUTH_PROVIDERS: "google, Apple" }), ["google"], "apple listed but not configured");
  assert.deepEqual(enabledProviders({ ...google, AUTH_PROVIDERS: "google", NEXT_PUBLIC_APP_URL: "" }), []);
  const apple = { APPLE_CLIENT_ID: "a", APPLE_TEAM_ID: "t", APPLE_KEY_ID: "k", APPLE_PRIVATE_KEY: "p" };
  assert.deepEqual(enabledProviders({ ...google, ...apple, AUTH_PROVIDERS: "apple,google" }), ["google", "apple"]);
});

test("next is same-origin only", () => {
  assert.equal(safeNext("/deals/1"), "/deals/1");
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "", null, undefined, 5, `/${"a".repeat(400)}`]) assert.equal(safeNext(bad), "/dashboard", String(bad));
});

test("state round-trips, and is refused when forged, stale or malformed", () => {
  const s = signFederatedState(state(), SECRET);
  assert.deepEqual(readFederatedState(s, SECRET, NOW + 1000), state());
  assert.equal(readFederatedState(s, "other-secret", NOW), null, "wrong key");
  assert.equal(readFederatedState(s, SECRET, NOW + 11 * 60 * 1000), null, "older than 10 minutes");
  const [body, sig] = s.split(".");
  const tampered = Buffer.from(JSON.stringify({ ...state(), n: "//evil" })).toString("base64url");
  assert.equal(readFederatedState(`${tampered}.${sig}`, SECRET, NOW), null, "payload changed");
  assert.equal(readFederatedState(`${body}.`, SECRET, NOW), null);
  assert.equal(readFederatedState(signFederatedState(state({ i: "signup", j: undefined }), SECRET), SECRET, NOW), null, "sign-up needs a journey");
  assert.equal(readFederatedState(signFederatedState(state({ p: "github" as never }), SECRET), SECRET, NOW), null);
  assert.ok(readFederatedState(signFederatedState(state({ i: "signup", j: "creator", n: undefined }), SECRET), SECRET, NOW));
});

test("nonces compare exactly", () => {
  assert.equal(nonceMatches("abc", "abc"), true);
  for (const [a, b] of [["abc", "abd"], ["abc", "ab"], ["", ""], [undefined, "x"], ["x", null]]) assert.equal(nonceMatches(a, b), false);
});

const claims = (over: Record<string, unknown> = {}) => ({ iss: "https://accounts.google.com", aud: "client", exp: NOW / 1000 + 600, nonce: "n".repeat(24), sub: "123", email: "Sara@Example.com", email_verified: true, name: "Sara", ...over });
const opts = { clientId: "client", nonce: "n".repeat(24), now: NOW };

test("ID token claims: issued to us, for this sign-in, recent, verified address", () => {
  assert.deepEqual(checkIdToken("google", claims(), opts), { ok: true, claims: { sub: "123", email: "sara@example.com", name: "Sara" } });
  assert.equal(checkIdToken("google", claims({ email_verified: "true" }), opts).ok, true);
  const problem = (c: Record<string, unknown>, provider: "google" | "apple" = "google") => {
    const r = checkIdToken(provider, c, opts);
    return r.ok ? null : r.problem;
  };
  assert.equal(problem(claims({ iss: "https://evil.example" })), "issuer");
  assert.equal(problem(claims({ aud: "someone-else" })), "audience");
  assert.equal(problem(claims({ exp: NOW / 1000 - 3600 })), "expired");
  assert.equal(problem(claims({ nonce: "other" })), "nonce");
  assert.equal(problem(claims({ nonce: undefined })), "nonce");
  assert.equal(problem(claims({ email_verified: false })), "unverified");
  assert.equal(problem(claims({ email: "not-an-email" })), "email");
  assert.equal(problem(claims({ sub: "" })), "subject");
  assert.equal(problem(claims(), "apple"), "issuer", "a Google token cannot finish an Apple sign-in");
  assert.equal(problem(claims({ iss: "https://appleid.apple.com" }), "apple"), null);
  assert.equal(checkIdToken("google", null, opts).ok, false);
});

test("authorize URLs ask only for basic sign-in scopes", () => {
  const g = new URL(googleAuthorizeUrl({ clientId: "c", redirectUri: "https://x/cb", state: "s", nonce: "n" }));
  assert.equal(g.searchParams.get("scope"), "openid email profile");
  assert.equal(g.searchParams.get("nonce"), "n");
  const a = new URL(appleAuthorizeUrl({ clientId: "c", redirectUri: "https://x/cb", state: "s", nonce: "n" }));
  assert.equal(a.searchParams.get("response_mode"), "form_post");
  assert.equal(a.searchParams.get("scope"), "name email");
});

test("Apple's client secret is a valid ES256 JWT", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const jwt = appleClientSecret({ teamId: "TEAM", keyId: "KEY", clientId: "com.example.web", privateKeyPem: pem.replace(/\n/g, "\\n"), now: NOW });
  const [h, b, s] = jwt.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(h, "base64url").toString()), { alg: "ES256", kid: "KEY" });
  const body = JSON.parse(Buffer.from(b, "base64url").toString());
  assert.equal(body.iss, "TEAM");
  assert.equal(body.sub, "com.example.web");
  assert.equal(body.aud, "https://appleid.apple.com");
  assert.ok(verify("sha256", Buffer.from(`${h}.${b}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")));
});

test("Apple's posted name", () => {
  assert.equal(appleNameFromPost(JSON.stringify({ name: { firstName: "Mona", lastName: "Ali" } })), "Mona Ali");
  for (const v of [null, "", "{", JSON.stringify({}), "x".repeat(3000)]) assert.equal(appleNameFromPost(v), null);
});

test("Google/Apple sign-up creates only a PENDING account with a case, never public sign-up", () => {
  const src = read("./federated.ts");
  assert.match(src, /auth\.admin\.createUser/);
  assert.match(src, /account_status: "pending_verification"/);
  assert.doesNotMatch(src, /account_status: "active"/);
  assert.doesNotMatch(src, /auth\.signUp|signInWithOAuth|inviteUserByEmail/);
  assert.match(src, /\.from\("verification_cases"\)/);
  const cb = read("../../app/auth/federated/[provider]/callback/route.ts");
  assert.match(cb, /consumeRateLimit\("access_request"/, "new accounts are rate limited like the email form");
  assert.match(cb, /return fail\("no_account"\)/, "signing in never creates an account");
  assert.match(cb, /nonceMatches\(jar\.get\(NONCE_COOKIE\)/, "the flow is bound to this browser");
});
