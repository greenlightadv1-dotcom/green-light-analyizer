import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PROFILE_MAX_AGE_MS,
  PROFILE_REFRESH_AFTER_MS,
  buildChannelProfile,
  buildProfilePrompt,
  isProfileDue,
  isProfileFresh,
  parseChannelProfile,
  type ModelCall,
} from "./channel-profile.ts";
import { MOCK_CHANNELS, scriptedModel } from "./daily-idea-fixtures.ts";
import { parseIsoDuration, splitRecentAndTop, type ChannelInputVideo } from "../youtube/channel-input.ts";

const NOW = new Date("2026-12-05T12:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

for (const c of MOCK_CHANNELS) {
  test(`${c.key}: the profile prompt carries the channel's own data`, () => {
    const prompt = buildProfilePrompt(c.input);
    assert.ok(prompt.includes(c.input.title));
    for (const v of c.input.recent) assert.ok(prompt.includes(v.title), v.title);
    assert.ok(prompt.includes("Most-viewed uploads"));
  });

  test(`${c.key}: a profile is built through the model call and validated`, async () => {
    const profile = await buildChannelProfile(c.input, { chat: scriptedModel() });
    assert.deepEqual(profile, c.profile);
  });
}

test("contact details in a channel description never reach the model", () => {
  const prompt = buildProfilePrompt(MOCK_CHANNELS[0].input);
  assert.ok(!prompt.includes("karim@example.com"));
  assert.ok(prompt.includes("locked: email hidden"));
});

test("a failed or unusable model answer builds nothing", async () => {
  const down = (async () => {
    throw new Error("down");
  }) as ModelCall;
  assert.equal(await buildChannelProfile(MOCK_CHANNELS[0].input, { chat: down }), null);
  const junk = (async (_req, validate) => ({ value: validate({ niche: "gaming" }) })) as ModelCall;
  assert.equal(await buildChannelProfile(MOCK_CHANNELS[0].input, { chat: junk }), null);
  assert.equal(await buildChannelProfile({ ...MOCK_CHANNELS[0].input, recent: [] }, { chat: scriptedModel() }), null);
});

test("parseChannelProfile needs niche, language and title style, and masks and caps the rest", () => {
  assert.equal(parseChannelProfile(null), null);
  assert.equal(parseChannelProfile({ niche: "x", language: "Arabic" }), null);
  const p = parseChannelProfile({
    niche: "gaming",
    language: "Arabic",
    title_style: "Loud titles, contact me on t.me/someone",
    sub_niches: ["a", "A", "b", 5, "c", "d", "e", "f", "g"],
    formats: "not a list",
    audience: "x".repeat(1000),
  });
  assert.ok(p);
  assert.ok(!p.title_style.includes("t.me/someone"));
  assert.deepEqual(p.sub_niches, ["a", "b", "c", "d", "e", "f"]);
  assert.deepEqual(p.formats, []);
  assert.equal(p.audience.length, 240);
  assert.equal(p.dialect, null);
});

test("a profile is rebuilt after a week and unusable after 30 days", () => {
  assert.equal(isProfileDue(ago(PROFILE_REFRESH_AFTER_MS - 1000), NOW), false);
  assert.equal(isProfileDue(ago(PROFILE_REFRESH_AFTER_MS), NOW), true);
  assert.equal(isProfileDue(null, NOW), true);
  assert.equal(isProfileFresh(ago(PROFILE_MAX_AGE_MS - 1000), NOW), true);
  assert.equal(isProfileFresh(ago(PROFILE_MAX_AGE_MS), NOW), false);
  assert.equal(isProfileFresh(undefined, NOW), false);
  assert.equal(isProfileFresh(ago(-3_600_000), NOW), false);
});

test("durations parse and the top list is the most-viewed of the uploads", () => {
  assert.equal(parseIsoDuration("PT1H2M3S"), 3723);
  assert.equal(parseIsoDuration("PT45S"), 45);
  assert.equal(parseIsoDuration("P0D"), 0);
  assert.equal(parseIsoDuration("nope"), null);
  assert.equal(parseIsoDuration(undefined), null);
  const videos: ChannelInputVideo[] = Array.from({ length: 40 }, (_, i) => ({
    title: `v${i}`,
    tags: [],
    viewCount: i === 35 ? 999_999 : i,
    publishedAt: null,
    durationSec: null,
  }));
  const { recent, top } = splitRecentAndTop(videos);
  assert.equal(recent.length, 30);
  assert.equal(top[0].title, "v35");
  assert.equal(top.length, 8);
});
