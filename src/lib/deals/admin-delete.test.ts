import { strict as assert } from "node:assert";
import { test } from "node:test";
import { adminDeleteRefusal } from "./admin-delete.ts";

test("an emailed deal that is new or in negotiation can be deleted by an admin", () => {
  for (const s of ["new", "negotiating", null]) assert.equal(adminDeleteRefusal({ company_id: null, deal_status: s }), null);
});

test("agreed, paid and disputed deals and in-app deals are kept", () => {
  for (const s of ["agreed", "paid", "disputed"]) assert.equal(adminDeleteRefusal({ company_id: null, deal_status: s }), "dealSettled");
  assert.equal(adminDeleteRefusal({ company_id: "00000000-0000-4000-8000-000000000099", deal_status: "new" }), "inAppDeal");
});
