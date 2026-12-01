import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePlatformHandle, isYoutubeChannelId } from "./handle.ts";

test("a bare handle is returned unchanged", () => {
  assert.equal(parsePlatformHandle("youtube", "@myChannel"), "@myChannel");
  assert.equal(parsePlatformHandle("tiktok", "@creator"), "@creator");
  assert.equal(parsePlatformHandle("twitch", "streamer"), "streamer");
  assert.equal(parsePlatformHandle("youtube", "  @spaced  "), "@spaced");
});

test("youtube links reduce to the handle", () => {
  assert.equal(parsePlatformHandle("youtube", "https://youtube.com/@myChannel"), "@myChannel");
  assert.equal(parsePlatformHandle("youtube", "https://www.youtube.com/@myChannel/videos"), "@myChannel");
  assert.equal(parsePlatformHandle("youtube", "youtube.com/@myChannel"), "@myChannel");
  // legacy /c/ and /user/ keep the raw name
  assert.equal(parsePlatformHandle("youtube", "https://youtube.com/c/SomeName"), "SomeName");
  assert.equal(parsePlatformHandle("youtube", "https://youtube.com/user/OldName"), "OldName");
});

test("a youtube /channel/UC… link keeps the channel id, and it round-trips", () => {
  const id = "UC1234567890abcdefghABCD";
  const parsed = parsePlatformHandle("youtube", `https://www.youtube.com/channel/${id}`);
  assert.equal(parsed, id);
  assert.ok(isYoutubeChannelId(parsed));
});

test("tiktok and other platforms take the first path segment", () => {
  assert.equal(parsePlatformHandle("tiktok", "https://www.tiktok.com/@creator"), "@creator");
  assert.equal(parsePlatformHandle("twitch", "https://twitch.tv/streamer"), "streamer");
  assert.equal(parsePlatformHandle("kick", "https://kick.com/streamer"), "streamer");
  assert.equal(parsePlatformHandle("instagram", "https://instagram.com/handle"), "handle");
});

test("junk and empty input are handled safely", () => {
  assert.equal(parsePlatformHandle("youtube", ""), "");
  assert.equal(parsePlatformHandle("youtube", "   "), "");
  // not a url, not matching the url heuristic → returned as typed
  assert.equal(parsePlatformHandle("youtube", "just some words"), "just some words");
});

test("isYoutubeChannelId only matches UC… ids", () => {
  assert.ok(isYoutubeChannelId("UC1234567890abcdefghABCD"));
  assert.ok(!isYoutubeChannelId("@handle"));
  assert.ok(!isYoutubeChannelId("UCshort"));
  assert.ok(!isYoutubeChannelId(""));
  assert.ok(!isYoutubeChannelId(null));
});
