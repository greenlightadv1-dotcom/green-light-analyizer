import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  dollarsToCents, escrowStage, feeCents, formatCents, parseAmountToCents, splitDeal, walletErrorKey,
  creatorNetFromDollars,
} from "./money.ts";

test("fees are integer and round half up, like the database", () => {
  assert.equal(feeCents(33333, 400), 1333);
  assert.equal(feeCents(50000, 300), 1500);
  assert.equal(feeCents(100, 400), 4);
  assert.equal(feeCents(12, 400), 0);
  assert.equal(feeCents(13, 400), 1);
});

test("a $500 deal: company pays $525, creator gets $475, platform keeps $50 (5% + 5%)", () => {
  const s = splitDeal(50000);
  assert.equal(s.companyPaysCents, 52500);
  assert.equal(s.creatorGetsCents, 47500);
  assert.equal(s.platformKeepsCents, 5000);
  assert.equal(s.companyPaysCents - s.creatorGetsCents, s.platformKeepsCents);
});

test("money is conserved for any amount", () => {
  for (let c = 100; c < 200000; c += 777) {
    const s = splitDeal(c);
    assert.equal(s.companyPaysCents - s.creatorGetsCents, s.platformKeepsCents);
    assert.ok(s.creatorGetsCents > 0);
  }
});

test("amounts parse to cents, including Arabic digits, and refuse the rest", () => {
  assert.equal(parseAmountToCents("500"), 50000);
  assert.equal(parseAmountToCents("1,250.75"), 125075);
  assert.equal(parseAmountToCents("12.5"), 1250);
  assert.equal(parseAmountToCents("٥٠٠"), 50000);
  assert.equal(parseAmountToCents("٥٠٠٫٥"), 50050);
  assert.equal(parseAmountToCents("-5"), null);
  assert.equal(parseAmountToCents("5.123"), null);
  assert.equal(parseAmountToCents("abc"), null);
  assert.equal(parseAmountToCents("0.5"), null);
  assert.equal(parseAmountToCents(""), null);
  assert.equal(parseAmountToCents("9999999999"), null);
});

test("dollars from a deal row become cents without float drift", () => {
  assert.equal(dollarsToCents(19.99), 1999);
  assert.equal(dollarsToCents(0.1 + 0.2), 30);
  assert.equal(dollarsToCents(null), null);
});

test("formatting", () => {
  assert.equal(formatCents(50000), "$500");
  assert.equal(formatCents(125075), "$1,250.75");
});

test("database refusals map to dictionary keys, anything else to a generic one", () => {
  assert.equal(walletErrorKey("wallet:insufficient_funds"), "wallet.errors.insufficient_funds");
  assert.equal(walletErrorKey("error: wallet:not_allowed (context)"), "wallet.errors.not_allowed");
  assert.equal(walletErrorKey("wallet:something_new"), "wallet.errors.failed");
  assert.equal(walletErrorKey("connection reset by peer"), "wallet.errors.failed");
  assert.equal(walletErrorKey(null), "wallet.errors.failed");
});

test("escrow stages", () => {
  assert.equal(escrowStage(null), "none");
  assert.equal(escrowStage({ status: "held", work_started_at: null }), "funded");
  assert.equal(escrowStage({ status: "held", work_started_at: "2026-12-11" }), "working");
  assert.equal(escrowStage({ status: "released", work_started_at: "x" }), "released");
  assert.equal(escrowStage({ status: "refunded", work_started_at: null }), "refunded");
});

test("the creator's net before agreeing matches the wallet's split (v0.0.1)", () => {
  assert.deepEqual(creatorNetFromDollars(500), { amountCents: 50_000, netCents: 47_500, feeCents: 2_500 });
  assert.deepEqual(creatorNetFromDollars("1250.50"), { amountCents: 125_050, netCents: 118_797, feeCents: 6_253 });
  assert.equal(creatorNetFromDollars(null), null);
  assert.equal(creatorNetFromDollars(0), null);
  assert.equal(creatorNetFromDollars(""), null);
  assert.equal(creatorNetFromDollars("abc"), null);
});
