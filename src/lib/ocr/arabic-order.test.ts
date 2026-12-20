import { test } from "node:test";
import assert from "node:assert/strict";
import { firstEmail, toLogicalLine, toLogicalText } from "./arabic-order.ts";

// The "visual" strings below are what the on-device reader printed for
// rendered offer screenshots on 2026-12-20 (PP-OCRv5 Arabic model).

test("an English line is left as it is", () => {
  const line = "Budget: $1,200 USD, paid 30 days after posting";
  assert.equal(toLogicalLine(line), line);
});

test("an Arabic line is put back in typing order", () => {
  assert.equal(toLogicalLine("ةدحاو ةقيقد نالعإلا ةدم"), "مدة الإعلان دقيقة واحدة");
});

test("numbers inside an Arabic line keep their own order", () => {
  assert.equal(
    toLogicalLine("موي 30 ـب رشنلا دعب رالود 1200 ةينازيملا"),
    "الميزانية 1200 دولار بعد النشر بـ 30 يوم",
  );
});

test("English words inside an Arabic line keep their own order", () => {
  assert.equal(toLogicalLine("Nova Energy قيرف كاعم"), "معاك فريق Nova Energy");
});

test("a price with a currency sign survives", () => {
  assert.equal(toLogicalLine("ةمزحلا لكل 850$ غلبملا"), "المبلغ 850$ لكل الحزمة");
});

test("Persian yeh from the model becomes Arabic yeh", () => {
  assert.equal(toLogicalLine("ریانی 15 داعیم رخآ"), "آخر ميعاد 15 يناير");
});

test("whole text: blank lines dropped, each line fixed", () => {
  const visual = "NovaEnergy\n\nةدحاو ةقيقد نالعإلا ةدم\n";
  assert.equal(toLogicalText(visual), "NovaEnergy\nمدة الإعلان دقيقة واحدة");
});

test("firstEmail finds the sender address", () => {
  assert.equal(firstEmail("From: deals@nova-energy.com\nHi"), "deals@nova-energy.com");
  assert.equal(firstEmail("no address here"), null);
});
