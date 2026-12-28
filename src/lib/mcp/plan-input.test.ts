import { strict as assert } from "node:assert";
import { test } from "node:test";
import { DAYS_AHEAD, planKey, readPlanItems } from "./plan-input.ts";

const today = new Date("2026-12-28T10:00:00Z");

test("plan items are cleaned, masked and kept to the site's limits", () => {
  const r = readPlanItems(
    {
      items: [
        { date: "2026-12-30", title: "  5 Free Fire   tricks ", idea: "Call me on 01012345678", scenes: [{ see: "intro", say: "hi", seconds: "12" }] },
        { date: "2027-01-02", title: "Challenge video" },
      ],
    },
    today,
  );
  assert.ok(r.ok);
  assert.equal(r.items[0].title, "5 Free Fire tricks");
  assert.doesNotMatch(r.items[0].idea, /01012345678/);
  assert.deepEqual(r.items[0].scenes, [{ see: "intro", say: "hi", seconds: 12 }]);
  assert.equal(r.items[1].idea, "");
});

test("bad plan input is refused with a reason Claude can act on", () => {
  assert.equal(readPlanItems({ items: [] }, today).ok, false);
  assert.equal(readPlanItems({}, today).ok, false);
  assert.equal(readPlanItems({ items: Array.from({ length: 32 }, () => ({ date: "2026-12-30", title: "x" })) }, today).ok, false);
  assert.equal(readPlanItems({ items: [{ date: "30-12-2026", title: "x" }] }, today).ok, false);
  assert.equal(readPlanItems({ items: [{ date: "2026-12-30" }] }, today).ok, false);
  assert.equal(readPlanItems({ items: [{ date: "2026-12-30", title: "x", idea: 5 }] }, today).ok, false);
  assert.equal(readPlanItems({ items: [{ date: "2026-12-30", title: "x".repeat(200) }] }, today).ok, false);
  assert.equal(readPlanItems({ items: [{ date: "2026-12-01", title: "x" }] }, today).ok, false);
  const far = new Date(today.getTime() + (DAYS_AHEAD + 1) * 86_400_000).toISOString().slice(0, 10);
  assert.equal(readPlanItems({ items: [{ date: far, title: "x" }] }, today).ok, false);
  assert.equal(readPlanItems({ items: [{ date: "2026-12-30", title: "x", scenes: "no" }] }, today).ok, false);
});

test("the same day and title count as one item", () => {
  assert.equal(planKey("2026-12-30", "  Five  Tricks "), planKey("2026-12-30", "five tricks"));
  assert.notEqual(planKey("2026-12-30", "a"), planKey("2026-12-31", "a"));
});

test("an edit changes only what is sent, masked, and refuses an empty title", async () => {
  const { readPlanEdit } = await import("./plan-input.ts");
  const r = readPlanEdit({ hook: "Watch till the end, call 01012345678", status: "drafting" }, today);
  assert.ok(r.ok);
  assert.deepEqual(Object.keys(r.patch).sort(), ["hook", "status"]);
  assert.doesNotMatch(r.patch.hook ?? "", /01012345678/);
  assert.equal(readPlanEdit({ idea: "" }, today).ok, true);
  assert.equal(readPlanEdit({ title: "  " }, today).ok, false);
  assert.equal(readPlanEdit({}, today).ok, false);
  assert.equal(readPlanEdit({ status: "deleted" }, today).ok, false);
  assert.equal(readPlanEdit({ date: "2028-01-01" }, today).ok, false);
  const moved = readPlanEdit({ date: "2027-01-05" }, today);
  assert.ok(moved.ok);
  assert.equal(moved.patch.plan_date, "2027-01-05");
});

test("an item is found by its day, narrowed by title, and never guessed", async () => {
  const { pickPlanItem } = await import("./plan-input.ts");
  const a = { id: "a", plan_date: "2026-12-30", title: "5 Free Fire tricks" };
  const b = { id: "b", plan_date: "2026-12-30", title: "Free Fire squad challenge" };
  assert.deepEqual(pickPlanItem([a], null), { ok: true, item: a });
  assert.equal(pickPlanItem([], null).ok, false);
  const several = pickPlanItem([a, b], null);
  assert.ok(!several.ok && several.reason === "several" && several.candidates.length === 2);
  assert.deepEqual(pickPlanItem([a, b], "squad"), { ok: true, item: b });
  assert.deepEqual(pickPlanItem([a, b], "  5 FREE fire tricks "), { ok: true, item: a });
  const both = pickPlanItem([a, b], "free fire");
  assert.ok(!both.ok && both.reason === "several");
  const none = pickPlanItem([a, b], "cooking");
  assert.ok(!none.ok && none.reason === "none" && none.candidates.length === 2);
});
