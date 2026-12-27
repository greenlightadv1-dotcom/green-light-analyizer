import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WALLET_PAUSED, walletErrorKey } from "./money.ts";

/**
 * Legal review, 2026-12-26: Green Light must not take in, hold or pay out deal
 * money until a licensed payment provider does it. These checks keep the
 * pause in the server actions, not only in the buttons.
 */
const src = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("the wallet is paused", () => {
  assert.equal(WALLET_PAUSED, true);
  assert.equal(walletErrorKey("wallet:paused"), "wallet.errors.paused");
});

test("funding a deal, a withdrawal and a top-up are refused on the server while paused", () => {
  const actions = src("app/(app)/wallet/actions.ts");
  for (const fn of ["fundDeal", "requestWithdrawal"]) {
    const body = actions.split(`export async function ${fn}(`)[1].split("\nexport async function ")[0];
    assert.match(body, /if \(WALLET_PAUSED\) return fail\("wallet\.errors\.paused"\);/, fn);
    // The refusal comes before any database call.
    assert.ok(body.indexOf("WALLET_PAUSED") < body.indexOf(".rpc("), fn);
  }
  const admin = src("app/(app)/admin/wallet/actions.ts");
  const credit = admin.split("export async function creditCompany(")[1].split("\nexport async function ")[0];
  assert.match(credit, /if \(WALLET_PAUSED\) return fail\("wallet\.errors\.paused"\);/);
  assert.ok(credit.indexOf("WALLET_PAUSED") < credit.indexOf(".rpc("));
});

test("the public money page no longer describes a wallet hold or a withdrawal", () => {
  const view = src("components/money/MoneyFlowView.tsx");
  // Five steps since the deal contract (2026-12-26): fee, start, draft, direct payment, confirm.
  assert.match(view, /moneyPage\.s5t/);
  const dict = src("lib/i18n/dictionaries/growth-pages.ts");
  const page = dict.slice(dict.indexOf("moneyPage: {"), dict.indexOf("freeMonth: {"));
  assert.doesNotMatch(page, /tops up|withdrawal|on hold/);
  assert.match(page, /pays the creator directly/);
  // The company pays the 7% platform fee before the deal starts; no separate fee invoices.
  assert.match(page, /platform service fee/);
  assert.doesNotMatch(page, /invoice/);
});
