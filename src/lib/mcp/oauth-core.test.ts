import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  connectorOrigin,
  allowedOrigins,
  authorizationServerMetadata,
  b64url,
  bearerToken,
  checkAuthorizeRequest,
  deriveKey,
  isAllowedRedirect,
  pkceMatches,
  protectedResourceMetadata,
  publicOrigin,
  readRegistration,
  redirectMatches,
  signAccessToken,
  signClient,
  signPending,
  verifyAccessToken,
  verifyClient,
  verifyPending,
  wwwAuthenticate,
} from "./oauth-core.ts";

const KEY = deriveKey("service-role-key-for-tests", "client")!;
const ACCESS = deriveKey("service-role-key-for-tests", "access")!;
const SITE = "https://www.greenlightadvs.com";
const ORIGINS = allowedOrigins(SITE);
const CLAUDE = "https://claude.ai/api/mcp/auth_callback";

const verifier = "a".repeat(20) + "-._~" + "B".repeat(30);
const challenge = b64url(createHash("sha256").update(verifier).digest());

function client(uris = [CLAUDE]) {
  const r = readRegistration({ redirect_uris: uris, client_name: "Claude", token_endpoint_auth_method: "none" });
  assert.ok(r.ok);
  return signClient(KEY, r.client);
}

function authorizeParams(extra: Record<string, string> = {}) {
  return new URLSearchParams({
    response_type: "code",
    client_id: client(),
    redirect_uri: CLAUDE,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "xyz",
    ...extra,
  });
}

test("keys are separate per purpose and absent without the service role key", () => {
  assert.equal(deriveKey(undefined, "client"), null);
  assert.notDeepEqual(KEY, ACCESS);
});

test("the server answers for its canonical origin and the www / bare twin only", () => {
  assert.deepEqual(ORIGINS, ["https://www.greenlightadvs.com", "https://greenlightadvs.com"]);
  assert.equal(publicOrigin("https://greenlightadvs.com", SITE), "https://greenlightadvs.com");
  assert.equal(publicOrigin("https://evil-preview.vercel.app", SITE), SITE);
  assert.deepEqual(allowedOrigins("http://localhost:3000"), ["http://localhost:3000"]);
});

test("discovery metadata matches what Claude reads", () => {
  const pr = protectedResourceMetadata("https://greenlightadvs.com");
  assert.equal(pr.resource, "https://greenlightadvs.com/mcp");
  assert.deepEqual(pr.authorization_servers, ["https://greenlightadvs.com"]);
  const as = authorizationServerMetadata("https://greenlightadvs.com");
  assert.equal(as.issuer, "https://greenlightadvs.com");
  assert.deepEqual(as.code_challenge_methods_supported, ["S256"]);
  assert.deepEqual(as.token_endpoint_auth_methods_supported, ["none"]);
  assert.ok(as.registration_endpoint.endsWith("/oauth/register"));
  assert.equal(
    wwwAuthenticate("https://greenlightadvs.com"),
    'Bearer resource_metadata="https://greenlightadvs.com/.well-known/oauth-protected-resource"',
  );
});

test("only Claude's callback and loopback addresses can be registered", () => {
  assert.ok(isAllowedRedirect(CLAUDE));
  assert.ok(isAllowedRedirect("https://claude.com/api/mcp/auth_callback"));
  assert.ok(isAllowedRedirect("http://localhost:3118/callback"));
  assert.ok(isAllowedRedirect("http://127.0.0.1/callback"));
  assert.ok(!isAllowedRedirect("https://evil.example/callback"));
  assert.ok(!isAllowedRedirect("https://claude.ai.evil.example/api/mcp/auth_callback"));
  assert.ok(!isAllowedRedirect("http://claude.ai/api/mcp/auth_callback"));
  assert.ok(!isAllowedRedirect("http://user:pw@localhost/callback"));
  assert.ok(!isAllowedRedirect("javascript:alert(1)"));
  const bad = readRegistration({ redirect_uris: ["https://evil.example/cb"] });
  assert.equal(bad.ok, false);
  assert.equal(readRegistration({ redirect_uris: [CLAUDE], token_endpoint_auth_method: "client_secret_basic" }).ok, false);
  assert.equal(readRegistration({ redirect_uris: [] }).ok, false);
});

test("a loopback redirect matches on any port; everything else exactly", () => {
  const reg = ["http://localhost/callback", "http://127.0.0.1/callback"];
  assert.ok(redirectMatches(reg, "http://localhost:51234/callback"));
  assert.ok(redirectMatches(reg, "http://127.0.0.1:9/callback"));
  assert.ok(!redirectMatches(reg, "http://localhost:51234/other"));
  assert.ok(redirectMatches([CLAUDE], CLAUDE));
  assert.ok(!redirectMatches([CLAUDE], CLAUDE + "?x=1"));
});

test("the client id is a signed registration that cannot be altered", () => {
  const id = client();
  const c = verifyClient(KEY, id);
  assert.ok(c);
  assert.deepEqual(c.redirect_uris, [CLAUDE]);
  const [body, sig] = id.slice(4).split(".");
  const forged = b64url(JSON.stringify({ redirect_uris: ["https://evil.example/cb"], client_name: "x", iat: 1 }));
  assert.equal(verifyClient(KEY, `glc_${forged}.${sig}`), null);
  assert.equal(verifyClient(KEY, `glc_${body}.${sig.slice(0, -1)}${sig.endsWith("A") ? "B" : "A"}`), null);
  assert.equal(verifyClient(ACCESS, id), null, "a different key does not verify");
  assert.equal(verifyClient(KEY, "not-a-client"), null);
});

test("an authorization request is checked before anyone is redirected", () => {
  const ok = checkAuthorizeRequest(authorizeParams(), KEY, ORIGINS);
  assert.ok(ok.ok);
  assert.equal(ok.request.resource, "https://www.greenlightadvs.com/mcp");
  assert.equal(ok.request.state, "xyz");

  // Unknown client: never redirected.
  const unknown = checkAuthorizeRequest(authorizeParams({ client_id: "glc_x.y" }), KEY, ORIGINS);
  assert.equal(unknown.ok, false);
  assert.equal(unknown.ok === false && unknown.redirect, null);

  // A redirect the client did not register: never redirected.
  const other = checkAuthorizeRequest(authorizeParams({ redirect_uri: "https://evil.example/cb" }), KEY, ORIGINS);
  assert.equal(other.ok === false && other.redirect, null);

  // Known redirect, bad request: the error goes back to the client.
  const noPkce = checkAuthorizeRequest(authorizeParams({ code_challenge: "" }), KEY, ORIGINS);
  assert.equal(noPkce.ok === false && noPkce.redirect, CLAUDE);
  const plain = checkAuthorizeRequest(authorizeParams({ code_challenge_method: "plain" }), KEY, ORIGINS);
  assert.equal(plain.ok, false);
  const scope = checkAuthorizeRequest(authorizeParams({ scope: "read write" }), KEY, ORIGINS);
  assert.equal(scope.ok === false && scope.error, "invalid_scope");
  const resource = checkAuthorizeRequest(authorizeParams({ resource: "https://other.example/mcp" }), KEY, ORIGINS);
  assert.equal(resource.ok === false && resource.error, "invalid_target");
  const twin = checkAuthorizeRequest(authorizeParams({ resource: "https://greenlightadvs.com/mcp" }), KEY, ORIGINS);
  assert.ok(twin.ok && twin.request.resource === "https://greenlightadvs.com/mcp");
});

test("PKCE accepts only the matching S256 verifier", () => {
  assert.ok(pkceMatches(verifier, challenge));
  assert.ok(!pkceMatches(verifier + "x", challenge));
  assert.ok(!pkceMatches("short", challenge));
  assert.ok(!pkceMatches(undefined, challenge));
});

test("access tokens expire, are bound to this server, and cannot be forged", () => {
  const now = new Date("2027-01-01T00:00:00Z");
  const { token, expiresIn } = signAccessToken(ACCESS, { grantId: "g1", userId: "u1", resource: "https://www.greenlightadvs.com/mcp" }, now);
  assert.equal(expiresIn, 3600);
  const resources = ORIGINS.map((o) => `${o}/mcp`);
  assert.equal(verifyAccessToken(ACCESS, token, resources, now)?.u, "u1");
  assert.equal(verifyAccessToken(ACCESS, token, resources, new Date(now.getTime() + 3601_000)), null, "expired");
  assert.equal(verifyAccessToken(ACCESS, token, ["https://other.example/mcp"], now), null, "other audience");
  assert.equal(verifyAccessToken(KEY, token, resources, now), null, "other key");
  const [body] = token.slice(4).split(".");
  assert.equal(verifyAccessToken(ACCESS, `gla_${body}.AAAA`, resources, now), null, "bad signature");
});

test("the bearer token comes only from the Authorization header", () => {
  assert.equal(bearerToken("Bearer abc.def"), "abc.def");
  assert.equal(bearerToken("bearer abc"), "abc");
  assert.equal(bearerToken("Basic abc"), null);
  assert.equal(bearerToken(null), null);
});

test("the pending request cookie is signed and short-lived", () => {
  const check = checkAuthorizeRequest(authorizeParams(), KEY, ORIGINS);
  assert.ok(check.ok);
  const now = new Date("2027-01-01T00:00:00Z");
  const cookie = signPending(KEY, check.request, now);
  assert.deepEqual(verifyPending(KEY, cookie, now), check.request);
  assert.equal(verifyPending(KEY, cookie, new Date(now.getTime() + 16 * 60_000)), null);
  const flipped = cookie.slice(0, -1) + (cookie.endsWith("A") ? "B" : "A");
  assert.equal(verifyPending(KEY, flipped, now), null);
  assert.equal(verifyPending(KEY, undefined, now), null);
});

test("the connector address shown is the host the site is served on, never a stranger's", () => {
  // Production: NEXT_PUBLIC_APP_URL is the apex, which redirects to www at the edge.
  assert.equal(connectorOrigin("www.greenlightadvs.com", "https://greenlightadvs.com"), "https://www.greenlightadvs.com");
  assert.equal(connectorOrigin("WWW.GreenLightAdvs.com", "https://greenlightadvs.com"), "https://www.greenlightadvs.com");
  assert.equal(connectorOrigin("greenlightadvs.com", "https://greenlightadvs.com"), "https://greenlightadvs.com");
  assert.equal(connectorOrigin("evil.example", "https://greenlightadvs.com"), "https://greenlightadvs.com");
  assert.equal(connectorOrigin("green-light-mu.vercel.app", "https://greenlightadvs.com"), "https://greenlightadvs.com");
  assert.equal(connectorOrigin(null, "https://greenlightadvs.com"), "https://greenlightadvs.com");
  assert.equal(connectorOrigin("localhost:3000", "http://localhost:3000"), "http://localhost:3000");
});
