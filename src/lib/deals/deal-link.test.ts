import { strict as assert } from "node:assert";
import { test } from "node:test";

import { DEAL_LINK_TTL_MS, bareEmail, canClaim, dealLinkSecret, signDealLink, verifyDealLink } from "./deal-link.ts";

const secret = dealLinkSecret("service-role-key")!;
const chat = "0f8fad5b-d9cb-469f-a165-70867728950e";
const now = Date.UTC(2027, 0, 2);

test("a signed link verifies back to its room", () => {
  const token = signDealLink(secret, chat, now);
  assert.deepEqual(verifyDealLink(secret, token, now + 1000), { ok: true, chatId: chat });
});

test("a link stops working after its lifetime", () => {
  const token = signDealLink(secret, chat, now);
  assert.deepEqual(verifyDealLink(secret, token, now + DEAL_LINK_TTL_MS + 1), { ok: false, reason: "expired" });
});

test("a changed room id, expiry or key is refused", () => {
  const token = signDealLink(secret, chat, now);
  const [, exp, sig] = token.split(".");
  assert.equal(verifyDealLink(secret, `1f8fad5b-d9cb-469f-a165-70867728950e.${exp}.${sig}`, now).ok, false);
  assert.equal(verifyDealLink(secret, `${chat}.${Number(exp) + 99999}.${sig}`, now).ok, false);
  assert.equal(verifyDealLink(dealLinkSecret("other-key")!, token, now).ok, false);
  assert.equal(verifyDealLink(secret, "nonsense", now).ok, false);
  assert.equal(verifyDealLink(secret, "", now).ok, false);
});

test("bareEmail reads both address forms", () => {
  assert.equal(bareEmail("Brand Team <Deals@Brand.com>"), "deals@brand.com");
  assert.equal(bareEmail("deals@brand.com"), "deals@brand.com");
  assert.equal(bareEmail("not an address"), null);
});

const room = { company_id: null, sender_email: "Brand <deals@brand.com>", deal_status: "negotiating" };
const company = { role: "company", account_status: "active", banned_at: null, primary_email: "deals@brand.com" };

test("the company that wrote the offer can open it", () => {
  assert.equal(canClaim(room, company), "ok");
});

test("a colleague on the same company domain can open it", () => {
  assert.equal(canClaim(room, { ...company, primary_email: "maya@brand.com" }), "ok");
});

test("the same free webmail domain is not enough", () => {
  const gmailRoom = { ...room, sender_email: "brand.deals@gmail.com" };
  assert.equal(canClaim(gmailRoom, { ...company, primary_email: "someone.else@gmail.com" }), "wrong_email");
  assert.equal(canClaim(gmailRoom, { ...company, primary_email: "Brand.Deals@gmail.com" }), "ok");
});

test("a room already in an account, a paid room, a creator or a pending account cannot be opened", () => {
  assert.equal(canClaim({ ...room, company_id: "x" }, company), "taken");
  assert.equal(canClaim({ ...room, deal_status: "paid" }, company), "closed");
  assert.equal(canClaim(room, { ...company, role: "creator" }), "not_company");
  assert.equal(canClaim(room, { ...company, banned_at: "2027-01-01" }), "not_company");
  assert.equal(canClaim(room, { ...company, account_status: "pending_verification" }), "pending");
  assert.equal(canClaim(room, { ...company, primary_email: "other@elsewhere.com" }), "wrong_email");
});
