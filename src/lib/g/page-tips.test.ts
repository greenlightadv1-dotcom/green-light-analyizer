import { strict as assert } from "node:assert";
import { test } from "node:test";
import { pageTipKey } from "./page-tips.ts";
import en from "../i18n/dictionaries/en.ts";
import ar from "../i18n/dictionaries/ar.ts";

test("each app page maps to its own tip, and the preview prefix is ignored", () => {
  assert.equal(pageTipKey("/dashboard"), "appShell.tips.dashboard");
  assert.equal(pageTipKey("/preview/dashboard"), "appShell.tips.dashboard");
  assert.equal(pageTipKey("/media-kit"), "appShell.tips.mediaKit");
  assert.equal(pageTipKey("/content-plan/2026-12-12"), "appShell.tips.contentPlan");
  assert.equal(pageTipKey("/admin/users"), "appShell.tips.admin");
});

test("an open deal is the deal room; the inbox list is the inbox", () => {
  assert.equal(pageTipKey("/inbox"), "appShell.tips.inbox");
  assert.equal(pageTipKey("/inbox/00000000-0000-4000-8000-00000000aa01"), "appShell.tips.dealRoom");
});

test("an unknown page falls back to a general line", () => {
  assert.equal(pageTipKey("/something-new"), "appShell.tips.fallback");
  assert.equal(pageTipKey("/"), "appShell.tips.fallback");
});

test("every tip key exists in English and Arabic", () => {
  const paths = ["/dashboard", "/onboarding", "/inbox", "/inbox/x", "/discover", "/opportunities", "/briefs", "/shortlists",
    "/collaborations", "/analyzer", "/media-kit", "/portfolio", "/content-plan", "/content", "/notifications", "/settings",
    "/wallet", "/subscription", "/support", "/team", "/pricing", "/download", "/admin", "/x"];
  for (const p of paths) {
    const key = pageTipKey(p).split(".").pop() as keyof typeof en.appShell.tips;
    assert.ok(en.appShell.tips[key], `en ${key}`);
    assert.ok(ar.appShell.tips[key], `ar ${key}`);
  }
});
