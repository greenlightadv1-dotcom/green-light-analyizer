#!/usr/bin/env node
/**
 * Preview the daily content idea for three invented channels (gaming, cooking,
 * tech) through the real pipeline: channel profile -> idea -> fit check.
 *
 *   node --experimental-strip-types scripts/check-daily-idea.mjs
 *       Uses a SCRIPTED stand-in for the model (src/lib/ai/daily-idea-fixtures.ts).
 *       Shows what is sent and how the checks and retries behave. The "ideas" it
 *       prints are hand-written fixtures, NOT model output.
 *
 *   NVIDIA_API_KEY=... NVIDIA_MODEL=... node --experimental-strip-types scripts/check-daily-idea.mjs --live
 *       Makes the real NVIDIA calls: the model writes the profile from each
 *       channel's data, then the idea, then the fit verdict. This is the only way
 *       to see what a real model suggests. It never prints the key.
 *
 *   --prompts   also print every prompt in full (default: the gaming channel's).
 */
import { readFileSync } from "node:fs";
import { MOCK_CHANNELS, scriptedModel } from "../src/lib/ai/daily-idea-fixtures.ts";
import { buildChannelProfile, buildProfilePrompt } from "../src/lib/ai/channel-profile.ts";
import { generateDailyIdea } from "../src/lib/ai/content-idea.ts";

for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    /* optional */
  }
}

const live = process.argv.includes("--live");
const allPrompts = process.argv.includes("--prompts");
const log = [];

function liveModel() {
  const key = (process.env.NVIDIA_API_KEY ?? "").trim();
  const model = process.env.NVIDIA_MODEL || "meta/llama-3.3-70b-instruct";
  if (!key) {
    console.error("--live needs NVIDIA_API_KEY (and NVIDIA_MODEL if the default is retired). Nothing was called.");
    process.exit(2);
  }
  return async (request, validate) => {
    const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "user", content: request.prompt }], temperature: request.temperature, max_tokens: request.maxTokens }),
      signal: AbortSignal.timeout(40_000),
    });
    if (!res.ok) {
      const e = new Error(`NVIDIA answered ${res.status}`);
      e.name = "AiUnavailableError";
      throw e;
    }
    const text = (await res.json()).choices?.[0]?.message?.content ?? "";
    const m = /\{[\s\S]*\}/.exec(text);
    if (!m) throw new Error("no JSON in the answer");
    log.push({ kind: "live", prompt: request.prompt });
    return { value: validate(JSON.parse(m[0])) };
  };
}

const chat = live ? liveModel() : scriptedModel(log);
console.log(live ? "MODE: LIVE (real NVIDIA calls)\n" : "MODE: FAKE MODEL (scripted stand-in; the ideas below are fixtures, not model output)\n");

for (const c of MOCK_CHANNELS) {
  console.log(`=== ${c.key.toUpperCase()}  (${c.input.title}) ===`);
  const profile = live ? await buildChannelProfile(c.input, { chat }) : c.profile;
  if (!profile) {
    console.log("profile: could not be built -> NO notification would be sent\n");
    continue;
  }
  console.log("profile:", JSON.stringify(profile));
  if (allPrompts || c.key === "gaming") {
    console.log("\n--- profile prompt ---\n" + buildProfilePrompt(c.input));
  }
  const before = log.length;
  const out = await generateDailyIdea({ profile, recentTitles: c.recentTitles, topTitles: c.topTitles, recentIdeas: [] }, { chat, deadlineAt: Date.now() + 60_000 });
  const ideaPrompts = log.slice(before).filter((l) => l.kind !== "profile");
  if (allPrompts || c.key === "gaming") {
    console.log("\n--- first idea prompt ---\n" + (ideaPrompts[0]?.prompt ?? "(none)"));
    const fit = ideaPrompts.find((l) => l.kind === "fit" || l.prompt.includes("check whether"));
    if (fit) console.log("\n--- first fit-check prompt ---\n" + fit.prompt);
  }
  console.log(
    out.ok
      ? `\nRESULT: send  (model calls for the idea: ${out.attempts} attempt${out.attempts > 1 ? "s" : ""})\n  idea: ${out.idea}\n`
      : `\nRESULT: SKIP, nothing sent  (reason: ${out.reason}, attempts: ${out.attempts})\n`,
  );
}
