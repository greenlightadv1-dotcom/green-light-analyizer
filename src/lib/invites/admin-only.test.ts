import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/**
 * "Invite to join" is for admins only (owner decision, 2026-12-25). The action
 * and the top bar cannot run here, so this checks the source: the button is
 * rendered only for admins, and the server action refuses everyone else even
 * when it is called directly. The recipient's "stop invitations" pages stay
 * public, because the person stopping is not signed in.
 */

const SRC = new URL("../../", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, SRC), "utf8");

test("sendJoinInvite checks for an admin before anything else", () => {
  const source = read("lib/invites/actions.ts");
  const start = source.indexOf("export async function sendJoinInvite(");
  assert.ok(start !== -1);
  const body = source.slice(start);
  const firstAwait = body.indexOf("await ");
  assert.equal(body.slice(firstAwait, firstAwait + 26), 'await requireRole("admin")');
  assert.ok(!/requireProfile\(/.test(source), "no plain member check left");
});

test("the top bar shows the Invite button to admins only", () => {
  const source = read("components/dashboard/TopBar.tsx");
  const uses = [...source.matchAll(/<InviteButton\b[^\n]*/g)].map((m) => m[0]);
  assert.equal(uses.length, 1);
  const line = source.split("\n").find((l) => l.includes("<InviteButton"))!;
  assert.match(line, /profile\.role === "admin" \? <InviteButton/);
});

test("the opt-out pages stay open to recipients who are not signed in", () => {
  for (const p of ["app/invite/stop/actions.ts", "app/api/invites/stop/route.ts", "app/invite/stop/page.tsx"]) {
    const source = read(p);
    assert.ok(!/require(Profile|Role|AnyStatusProfile)\(/.test(source), p);
  }
});
