import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackContentIdea } from "./content-idea.ts";

test("fallback returns Arabic for an Arabic language, English otherwise", () => {
  const ar = fallbackContentIdea("ar", new Date("2026-12-01T00:00:00Z"));
  const en = fallbackContentIdea("en", new Date("2026-12-01T00:00:00Z"));
  assert.ok(/[؀-ۿ]/.test(ar), "arabic idea has arabic script");
  assert.ok(!/[؀-ۿ]/.test(en), "english idea has no arabic script");
});

test("fallback rotates by day so the same line isn't repeated day to day", () => {
  const d1 = fallbackContentIdea("en", new Date("2026-12-01T00:00:00Z"));
  const d2 = fallbackContentIdea("en", new Date("2026-12-02T00:00:00Z"));
  assert.notEqual(d1, d2);
});

test("fallback always returns a non-empty string, even with no language", () => {
  assert.ok(fallbackContentIdea(null).length > 0);
  assert.ok(fallbackContentIdea(undefined).length > 0);
});
