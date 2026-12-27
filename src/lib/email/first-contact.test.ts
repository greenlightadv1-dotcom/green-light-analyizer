import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { firstContactBlock, firstContactFooter } from "./first-contact.ts";

const ok = { address: "partner@brand.example", risky: false, alreadySent: false, optedOut: false, text: "Thanks for the offer. My rate is $500." };

test("a first email to an ordinary address is allowed", () => {
  assert.equal(firstContactBlock(ok), null);
  assert.equal(firstContactBlock({ ...ok, address: "someone@gmail.com", text: "شكرًا على العرض. سعري للمحتوى ده $500، ممكن نبدأ الأسبوع الجاي." }), null);
});

test("each limit blocks on its own", () => {
  assert.equal(firstContactBlock({ ...ok, risky: true }), "risky");
  assert.equal(firstContactBlock({ ...ok, optedOut: true }), "stopped");
  assert.equal(firstContactBlock({ ...ok, alreadySent: true }), "waiting");
  for (const text of ["see https://x.example/pay", "log in at brand-pay.com", "www.brand.com"]) assert.equal(firstContactBlock({ ...ok, text }), "link", text);
  for (const address of ["no-reply@brand.example", "deals@greenlightadvs.com", "someone.ab12@analyze.greenlightadvs.com", "news@brand.example"]) {
    assert.equal(firstContactBlock({ ...ok, address }), "address", address);
  }
});

test("the footer names the creator and carries the stop link", () => {
  const footer = firstContactFooter("Maha", "https://www.greenlightadvs.com/invite/stop?t=x");
  assert.match(footer, /Maha/);
  assert.match(footer, /invite\/stop\?t=x/);
});

test("sendMessage confirms and checks a first contact before anything is stored", () => {
  const source = readFileSync(new URL("../../app/(app)/inbox/[chatId]/actions.ts", import.meta.url), "utf8");
  const body = source.slice(source.indexOf("export async function sendMessage("), source.indexOf("export async function updateDealStatus("));
  const order = ["hasWrittenToCreator(", "firstContactBlock(", 'formData.get("confirm_email")', '"analyzer_first_email_lock"', '"analyzer_first_email"', "consumeGlobalBudget(", '.from("messages")', "processRelay("].map((s) => body.indexOf(s));
  assert.ok(order.every((n) => n !== -1), `missing step: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});
