import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { CONSENT_FIELD, PRIVACY_CONSENT_FIELD, PRIVACY_CONSENT_VERSION, TERMS_CONSENT_VERSION, bothConsentsTicked, consentTicked, needsConsent } from "./terms-consent.ts";

test("only a ticked box counts as consent", () => {
  assert.equal(consentTicked("on"), true);
  for (const v of [null, undefined, "", "off", "true", "1", "ON"]) assert.equal(consentTicked(v), false);
});

test("the Terms and the Privacy Policy are two boxes, and both must be ticked", () => {
  const form = (fields: Record<string, string>) => ({ get: (name: string) => fields[name] ?? null });
  assert.notEqual(CONSENT_FIELD, PRIVACY_CONSENT_FIELD);
  assert.equal(bothConsentsTicked(form({ [CONSENT_FIELD]: "on", [PRIVACY_CONSENT_FIELD]: "on" })), true);
  assert.equal(bothConsentsTicked(form({ [CONSENT_FIELD]: "on" })), false);
  assert.equal(bothConsentsTicked(form({ [PRIVACY_CONSENT_FIELD]: "on" })), false);
  assert.equal(bothConsentsTicked(form({})), false);
});

test("an account that accepted the current versions is not asked again", () => {
  assert.equal(needsConsent({ terms_accepted_version: TERMS_CONSENT_VERSION, privacy_accepted_version: PRIVACY_CONSENT_VERSION }), false);
});

test("an account that never accepted, or accepted an older version, is asked", () => {
  assert.equal(needsConsent({ terms_accepted_version: null, privacy_accepted_version: null }), true);
  assert.equal(needsConsent({ terms_accepted_version: "2026-01-01", privacy_accepted_version: PRIVACY_CONSENT_VERSION }), true);
  assert.equal(needsConsent({ terms_accepted_version: TERMS_CONSENT_VERSION, privacy_accepted_version: "2026-01-01" }), true);
});

test("before migration 0057 (no columns) nobody is locked out", () => {
  assert.equal(needsConsent({}), false);
});

test("the versions are real dates, no later than the pages' last-updated dates", () => {
  const legal = readFileSync(new URL("./constants/legal.ts", import.meta.url), "utf8");
  const updated = (name: string) => {
    const m = legal.match(new RegExp(`${name} = "([^"]+)"`));
    assert.ok(m, `${name} not found`);
    return Date.parse(`${m[1]} UTC`);
  };
  for (const [version, page] of [
    [TERMS_CONSENT_VERSION, "TERMS_LAST_UPDATED"],
    [PRIVACY_CONSENT_VERSION, "PRIVACY_LAST_UPDATED"],
  ] as const) {
    assert.match(version, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Date.parse(`${version}T00:00:00Z`) <= updated(page), `${version} is after ${page}`);
  }
});
