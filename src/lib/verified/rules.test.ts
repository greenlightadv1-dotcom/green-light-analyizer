import { test } from "node:test";
import assert from "node:assert/strict";
import { isSlug, kitSyncedAt, verifiedStatus, VERIFIED_SYNC_FRESH_MS } from "./rules.ts";

const now = new Date("2027-01-12T10:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

const base = {
  role: "creator",
  accountStatus: "active",
  bannedAt: null,
  identityReviewedAt: "2026-12-20T09:00:00Z",
  kits: [{ platform: "youtube", syncedAt: daysAgo(2) }],
};

test("verified needs an approved identity review and a fresh platform connection", () => {
  const s = verifiedStatus(base, now);
  assert.equal(s.verified, true);
  assert.deepEqual(s.missing, []);
  assert.equal(s.connections.length, 1);
  assert.equal(s.connections[0].platform, "youtube");
});

test("no identity review: not verified, identity missing", () => {
  const s = verifiedStatus({ ...base, identityReviewedAt: null }, now);
  assert.equal(s.verified, false);
  assert.deepEqual(s.missing, ["identity"]);
});

test("a connection synced 30 days ago or more does not count", () => {
  const stale = new Date(now.getTime() - VERIFIED_SYNC_FRESH_MS).toISOString();
  const s = verifiedStatus({ ...base, kits: [{ platform: "youtube", syncedAt: stale }] }, now);
  assert.equal(s.verified, false);
  assert.deepEqual(s.missing, ["platform"]);
});

test("a typed kit with no sync does not count", () => {
  const s = verifiedStatus({ ...base, kits: [{ platform: "instagram", syncedAt: null }] }, now);
  assert.deepEqual(s.missing, ["platform"]);
});

test("banned, pending or non-creator accounts are never verified and show nothing", () => {
  for (const bad of [{ bannedAt: daysAgo(1) }, { accountStatus: "pending_verification" }, { role: "company" }]) {
    const s = verifiedStatus({ ...base, ...bad }, now);
    assert.equal(s.verified, false);
    assert.ok(s.missing.includes("account"));
    assert.equal(s.identityReviewedAt, null);
    assert.deepEqual(s.connections, []);
  }
});

test("connections are de-duplicated, unknown platforms dropped, newest first", () => {
  const s = verifiedStatus(
    {
      ...base,
      kits: [
        { platform: "tiktok", syncedAt: daysAgo(5) },
        { platform: "youtube", syncedAt: daysAgo(1) },
        { platform: "youtube", syncedAt: daysAgo(3) },
        { platform: "x", syncedAt: daysAgo(1) },
      ],
    },
    now,
  );
  assert.deepEqual(s.connections.map((c) => c.platform), ["youtube", "tiktok"]);
});

test("a sync time in the future is ignored", () => {
  const s = verifiedStatus({ ...base, kits: [{ platform: "youtube", syncedAt: "2027-02-01T00:00:00Z" }] }, now);
  assert.deepEqual(s.missing, ["platform"]);
});

test("kitSyncedAt reads YouTube's own clock and the shared one for the rest", () => {
  assert.equal(kitSyncedAt({ platform: "youtube", youtube_stats_synced_at: "a", stats_synced_at: "b" }), "a");
  assert.equal(kitSyncedAt({ platform: "twitch", youtube_stats_synced_at: "a", stats_synced_at: "b" }), "b");
  assert.equal(kitSyncedAt({ platform: "kick" }), null);
});

test("isSlug accepts media kit slugs and refuses anything else", () => {
  assert.equal(isSlug("ahmedgames"), true);
  assert.equal(isSlug("ahmed1234"), true);
  assert.equal(isSlug("Ahmed"), false);
  assert.equal(isSlug("../x"), false);
  assert.equal(isSlug(""), false);
  assert.equal(isSlug("a".repeat(65)), false);
});
