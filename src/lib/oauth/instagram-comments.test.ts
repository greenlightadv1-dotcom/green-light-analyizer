import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMENTS_PER_POST, MAX_COMMENT_CHARS, POSTS_TO_READ, commentTexts, postsWithComments } from "./instagram-comments.ts";

test("only recent posts that have comments are read, at most POSTS_TO_READ", () => {
  const data = [
    { id: "1", comments_count: 3 },
    { id: "2", comments_count: 0 },
    { id: "bad", comments_count: 9 },
    ...Array.from({ length: 10 }, (_, i) => ({ id: String(10 + i), comments_count: 1 })),
  ];
  const ids = postsWithComments({ data });
  assert.equal(ids.length, POSTS_TO_READ);
  assert.equal(ids[0], "1");
  assert.ok(!ids.includes("2") && !ids.includes("bad"));
  assert.deepEqual(postsWithComments({ error: {} }), []);
});

test("comment texts are cleaned, cut and capped; mention-only comments are dropped", () => {
  const long = "a".repeat(MAX_COMMENT_CHARS + 50);
  const texts = commentTexts({
    data: [{ text: "  love   this\nvideo " }, { text: "@friend @other" }, { text: "" }, { text: 5 }, { text: long }],
  });
  assert.deepEqual(texts, ["love this video", "a".repeat(MAX_COMMENT_CHARS)]);
  const many = commentTexts({ data: Array.from({ length: 60 }, (_, i) => ({ text: `c${i}` })) });
  assert.equal(many.length, COMMENTS_PER_POST);
  assert.deepEqual(commentTexts(null), []);
});
