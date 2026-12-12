import { strict as assert } from "node:assert";
import { test } from "node:test";
import { dealKpis, logoTile } from "./logo-tile.ts";

test("a company keeps the same tile, lettered from its domain", () => {
  const a = logoTile("partnerships@northwind.example");
  assert.equal(a.letter, "N");
  assert.deepEqual(logoTile("growth@northwind.example"), a);
  assert.equal(logoTile("hello@www.lumen.example").letter, "L");
  assert.equal(logoTile(null).letter, "?");
});

test("dashboard figures come from real rows and are null without data", () => {
  assert.deepEqual(dealKpis([]), { open: 0, waiting: 0, value: null, roomPct: null });
  const k = dealKpis([
    { deal_status: "new", offered_amount: 1000, recommended_price_usd: 1200 },
    { deal_status: "negotiating", offered_amount: "500", recommended_price_usd: null },
    { deal_status: "paid", offered_amount: 9000, recommended_price_usd: 9000 },
  ]);
  assert.equal(k.open, 2);
  assert.equal(k.waiting, 1);
  assert.equal(k.value, 1500);
  assert.equal(k.roomPct, 20);
  // A $90 offer against a $1,000 fair price doesn't swamp a fair big deal.
  const w = dealKpis([
    { deal_status: "new", offered_amount: 90, recommended_price_usd: 1000 },
    { deal_status: "new", offered_amount: 2000, recommended_price_usd: 2000 },
  ]);
  assert.equal(w.roomPct, 44);
});
