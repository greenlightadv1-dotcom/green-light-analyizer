import { strict as assert } from "node:assert";
import { test } from "node:test";
import { normalizeSocial, socialUrl } from "./social-url.ts";

test("a pasted link is reduced to the handle", () => {
  assert.equal(normalizeSocial("youtube", "https://www.youtube.com/@sonic"), "@sonic");
  assert.equal(normalizeSocial("youtube", "youtube.com/channel/UCabcdefghijklmnopqrstuv"), "UCabcdefghijklmnopqrstuv");
  assert.equal(normalizeSocial("instagram", "https://instagram.com/sonic/"), "sonic");
  assert.equal(normalizeSocial("x", "https://x.com/sonic"), "sonic");
  assert.equal(normalizeSocial("twitch", "@sonic"), "@sonic");
});

test("a stored handle becomes a real channel link", () => {
  assert.equal(socialUrl("youtube", "@sonic"), "https://www.youtube.com/@sonic");
  assert.equal(socialUrl("youtube", "UCabcdefghijklmnopqrstuv"), "https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv");
  assert.equal(socialUrl("tiktok", "sonic"), "https://www.tiktok.com/@sonic");
  assert.equal(socialUrl("instagram", "so.nic_1"), "https://www.instagram.com/so.nic_1");
  assert.equal(socialUrl("twitch", "sonic"), "https://www.twitch.tv/sonic");
});

test("unsafe or non-https values never become links", () => {
  assert.equal(socialUrl("youtube", "javascript:alert(1)"), null);
  assert.equal(socialUrl("youtube", "http://example.com"), null);
  assert.equal(socialUrl("x", "a b c"), null);
  assert.equal(socialUrl("x", ""), null);
  assert.equal(socialUrl("youtube", "https://www.youtube.com/@sonic"), "https://www.youtube.com/@sonic");
});
