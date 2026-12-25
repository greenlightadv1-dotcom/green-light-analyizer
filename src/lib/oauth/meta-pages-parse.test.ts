import { test } from "node:test";
import assert from "node:assert/strict";
import { grantedPageIds } from "./meta-pages-parse.ts";

test("granted Page ids come from the page scopes only, once each", () => {
  const body = {
    data: {
      granular_scopes: [
        { scope: "pages_show_list", target_ids: ["11", "22"] },
        { scope: "pages_read_engagement", target_ids: ["22"] },
        { scope: "instagram_basic", target_ids: ["99"] },
        { scope: "pages_show_list", target_ids: ["../me"] },
      ],
    },
  };
  assert.deepEqual(grantedPageIds(body), ["11", "22"]);
  assert.deepEqual(grantedPageIds({ data: {} }), []);
  assert.deepEqual(grantedPageIds(null), []);
});
