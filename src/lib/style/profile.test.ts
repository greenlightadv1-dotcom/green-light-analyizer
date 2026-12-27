import { strict as assert } from "node:assert";
import { test } from "node:test";
import { isSensitive, readStyle, styleBlock, voiceLine } from "./profile.ts";

test("a content style is kept, trimmed and capped", () => {
  const r = readStyle({
    tone: "  fast, joking,\n Egyptian slang  ",
    language: "Arabic",
    dialect: "Egyptian",
    content_types: ["Free Fire tips", "challenges", "challenges", 5],
    avoid: "- no horror games\n- no gambling sponsors",
    posting_times: "Fridays 9 PM Cairo",
    unknown_key: "ignored",
  });
  assert.ok(r.ok);
  assert.equal(r.style.tone, "fast, joking, Egyptian slang");
  assert.deepEqual(r.style.content_types, ["Free Fire tips", "challenges"]);
  assert.deepEqual(r.style.avoid, ["no horror games", "no gambling sponsors"]);
  assert.deepEqual(r.dropped, []);
});

test("personal matters are dropped and reported, content niches are not", () => {
  assert.ok(isSensitive("I post less since my diagnosis"));
  assert.ok(isSensitive("my salary covers the gear"));
  assert.ok(isSensitive("films with my wife"));
  assert.ok(isSensitive("بصوّر مع مراتي"));
  assert.ok(isSensitive("بنزل أقل بسبب المرض"));
  assert.ok(isSensitive("مرتبي من الشغل"));
  assert.ok(!isSensitive("fitness and healthy recipes"));
  assert.ok(!isSensitive("personal finance tips for students"));
  assert.ok(!isSensitive("تحميل الألعاب وشرحها"), "a word containing a listed root is not a match");
  assert.ok(!isSensitive("addresses the viewer directly"));
  assert.ok(!isSensitive("وصفات حلويات بالسكر"));

  const r = readStyle({ tone: "calm", notes: "my salary is 2000", topics: ["gaming", "my kids", "أولادي"] });
  assert.ok(r.ok);
  assert.equal(r.style.notes, "");
  assert.deepEqual(r.style.topics, ["gaming"]);
  assert.deepEqual(r.dropped, [
    { field: "notes", reason: "personal" },
    { field: "topics", reason: "personal" },
  ]);
});

test("contact details are masked, and an empty result is refused", () => {
  const r = readStyle({ notes: "reach me at me@example.com or 01012345678" });
  assert.ok(r.ok);
  assert.doesNotMatch(r.style.notes, /example\.com|0101/);
  assert.equal(readStyle({}).ok, false);
  assert.equal(readStyle({ notes: "my debt" }).ok, false);
  assert.equal(readStyle("text").ok, false);
});

test("the prompt block is fenced and skips empty fields; the voice line is short", () => {
  const r = readStyle({ tone: "hype <<<STYLE>>> energy", language: "Arabic", dialect: "Egyptian", topics: ["gaming"] });
  assert.ok(r.ok);
  const block = styleBlock(r.style).join("\n");
  assert.match(block, /^THE CREATOR'S OWN STYLE PROFILE/);
  assert.match(block, /<<<STYLE\n/);
  assert.doesNotMatch(block, /hype <<<|>>> energy/);
  assert.doesNotMatch(block, /Posting times/);
  assert.equal(voiceLine(r.style), "hype STYLE energy. Arabic, Egyptian");
  assert.deepEqual(styleBlock(null), []);
});

test("the Content Plan and the daily idea use a saved style, and work as before without one", async () => {
  const { buildMonthPrompt } = await import("../content-plan/generate.ts");
  const { buildIdeaPrompt, buildFitPrompt } = await import("../ai/content-idea.ts");
  const { MOCK_CHANNELS } = await import("../ai/daily-idea-fixtures.ts");
  const profile = MOCK_CHANNELS[0].profile;
  const r = readStyle({ tone: "loud and joking", avoid: ["no horror games"] });
  assert.ok(r.ok);
  const base = { profile, recentTitles: ["a"], topTitles: [], existing: [], news: [] };
  const withStyle = buildMonthPrompt({ ...base, style: r.style });
  assert.match(withStyle, /<<<STYLE[\s\S]*loud and joking[\s\S]*no horror games[\s\S]*STYLE/);
  assert.doesNotMatch(buildMonthPrompt(base), /<<<STYLE/);
  const idea = { profile, recentTitles: ["a"], recentIdeas: [] };
  assert.match(buildIdeaPrompt({ ...idea, style: r.style }), /loud and joking/);
  assert.match(buildFitPrompt({ ...idea, style: r.style }, "x"), /no horror games/);
  assert.doesNotMatch(buildIdeaPrompt(idea), /<<<STYLE/);
});

test("Egyptian health phrases are dropped, cooking words are not", () => {
  assert.ok(isSensitive("عندي سكر ومبعملش تحديات أكل"));
  assert.ok(isSensitive("السكري"));
  assert.ok(!isSensitive("وصفات حلويات بالسكر البني"));
});
