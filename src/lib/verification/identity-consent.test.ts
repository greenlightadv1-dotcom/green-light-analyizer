import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { IDENTITY_DOC_TYPES, identityConsentGiven, isIdentityDocType } from "./identity-consent.ts";
import { DOCUMENTS } from "./rules.ts";

const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("identity images are the camera images, and need a ticked consent", () => {
  assert.deepEqual([...IDENTITY_DOC_TYPES].sort(), [...DOCUMENTS.creator_kyc.camera].sort());
  assert.ok(isIdentityDocType("selfie") && isIdentityDocType("id_front") && isIdentityDocType("id_back"));
  assert.ok(!isIdentityDocType("profile_photo") && !isIdentityDocType("commercial_register"));
  assert.equal(identityConsentGiven("yes"), true);
  for (const v of [null, undefined, "", "no", "on", "true", true]) assert.equal(identityConsentGiven(v), false);
});

test("the upload refuses an identity image sent without consent, and records the consent", () => {
  const store = src("lib/verification/documents-server.ts");
  assert.match(store, /identity && !identityConsentGiven\(consentRaw\)\) return \{ status: 400, body: \{ error: "consent" \} \}/);
  assert.match(store, /identity_consent_at: new Date\(\)\.toISOString\(\)/);
  for (const route of ["app/api/verification/documents/route.ts", "app/api/applications/documents/route.ts"]) {
    assert.match(src(route), /form\?\.get\(IDENTITY_CONSENT_FIELD\)/, route);
  }
  assert.match(src("components/verification/CameraCapture.tsx"), /disabled=\{!consent\}/);
});

test("identity images are deleted right after a decision, and only for that case", () => {
  const action = src("app/(app)/admin/verification/actions.ts");
  assert.match(action, /if \(action === "approve" \|\| action === "reject"\) await purgeIdentityImages\(caseId\);/);
  const purge = src("lib/verification/identity-purge.ts");
  // Scoped to the decided case: never a sweep over older cases (the owner decides those).
  assert.match(purge, /\.eq\("case_id", caseId\)/);
  assert.match(purge, /verification_identity_purge_mark/);
  const migration = readFileSync(new URL("../../../supabase/migrations/0061_identity_images_deleted_after_review.sql", import.meta.url), "utf8");
  // The migration itself deletes nothing and touches no stored file.
  const topLevel = migration.replace(/\$\$[\s\S]*?\$\$/g, "").replace(/--.*$/gm, "");
  assert.doesNotMatch(topLevel, /delete from|update public\.verification_documents|storage\.objects/i);
  assert.match(migration, /c\.status in \('approved', 'rejected'\)/);
});
