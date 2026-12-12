import { test } from "node:test";
import assert from "node:assert/strict";
import { perch, springStep } from "./flight.ts";

const v = { W: 1400, H: 900, r: 19, rtl: false, wide: true };

test("the spring settles on its target", () => {
  let s = { x: 0, y: 0, vx: 0, vy: 0 };
  for (let i = 0; i < 240; i++) s = springStep(s, { x: 300, y: 120 }, 1 / 60);
  assert.ok(Math.abs(s.x - 300) < 0.5 && Math.abs(s.y - 120) < 0.5);
});

test("G perches just after a heading's text, on the reading side", () => {
  const box = { left: 300, right: 1000, top: 180, bottom: 230 };
  const text = { left: 300, right: 640, top: 180, bottom: 230 };
  assert.deepEqual(perch("heading", box, text, v), { x: 640 + 19 + 14, y: 205 });
  const rtl = perch("heading", box, { left: 660, right: 1000, top: 180, bottom: 230 }, { ...v, rtl: true });
  assert.deepEqual(rtl, { x: 660 - 19 - 14, y: 205 });
});

test("with no room beside a heading, G sits above the end of its line", () => {
  const box = { left: 20, right: 480, top: 200, bottom: 240 };
  const text = { left: 20, right: 478, top: 200, bottom: 240 };
  const p = perch("heading", box, text, { ...v, W: 500 });
  assert.equal(p.y, 200 - 19 - 6);
  assert.ok(p.x <= 500 - 19 - 8);
});

test("on a card G sits on the top border near the far corner", () => {
  const card = { left: 100, right: 700, top: 400, bottom: 700 };
  assert.deepEqual(perch("card", card, null, v), { x: 656, y: 400 });
  assert.deepEqual(perch("card", card, null, { ...v, rtl: true }), { x: 144, y: 400 });
});

test("on phones G stays clear of the tab bar", () => {
  const card = { left: 20, right: 480, top: 860, bottom: 1200 };
  const p = perch("card", card, null, { W: 500, H: 900, r: 15, rtl: false, wide: false });
  assert.ok(p.y <= 900 - 15 - 8 - 88);
});
