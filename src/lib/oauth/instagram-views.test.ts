import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMediaViews } from "./instagram-views.ts";

test("reads the views value, and nothing when Meta has none", () => {
  assert.equal(parseMediaViews({ data: [{ name: "views", values: [{ value: 420 }] }] }), 420);
  assert.equal(parseMediaViews({ data: [{ values: [{ value: 0 }] }] }), 0);
  assert.equal(parseMediaViews({ data: [] }), null);
  assert.equal(parseMediaViews({ error: {} }), null);
  assert.equal(parseMediaViews(null), null);
});
