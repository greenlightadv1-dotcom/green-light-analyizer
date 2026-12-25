import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/**
 * /admin/replies shows who was invited and what they answered, so it is for
 * admins only, checked on the server. The page and its action cannot run here
 * (they import server-only modules), so this reads their source.
 */
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("the page and the preview action both require the admin role before reading", () => {
  const page = read("../../app/(app)/admin/replies/page.tsx");
  assert.match(page, /await requireRole\("admin"\);\s*const data = await loadInviteTracking\(\)/);
  const action = read("../../app/(app)/admin/replies/actions.ts");
  assert.match(action, /^"use server";/);
  assert.match(action, /await requireRole\("admin"\);\s*return loadInvitePreview\(/);
});

test("the preview is drawn in a fully sandboxed iframe, and replies as text", () => {
  const preview = read("../../components/admin-replies/InvitePreview.tsx");
  assert.match(preview, /sandbox=""/);
  assert.doesNotMatch(preview, /allow-scripts|allow-same-origin|allow-popups|allow-top-navigation|allow-forms/);
  const page = read("../../app/(app)/admin/replies/page.tsx");
  assert.doesNotMatch(page, /dangerouslySetInnerHTML/);
});

test("the tracking module only reads from Resend", () => {
  const reader = read("./resend-read.ts");
  assert.doesNotMatch(reader, /method:\s*"(POST|PUT|PATCH|DELETE)"/);
  const tracking = read("./tracking.ts");
  assert.doesNotMatch(tracking, /\.(insert|update|upsert|delete)\(/);
});
