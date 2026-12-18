import { test } from "node:test";
import assert from "node:assert/strict";
import { detectContentRequest, detectServicePitch, hasOfferSignal } from "./service-pitch.ts";

// Shapes taken from a creator's real inbox (2026-12), reworded, no names.
const PITCHES: { subject: string; bodyText: string }[] = [
  { subject: "ثامنيلات لقناتكم", bodyText: "السلام عليكم، بعمل تصاميم ثامنيلات لقنوات يوتيوب. شفت قناتكم ودي عيّنة من شغلي مرفقة." },
  { subject: "شورتس لقناتك - تجربة مجانية", bodyText: "أهلاً، أنا مونتير. بتفرج على قناتك. عندي أربع نماذج قص، وأقدر أعمل تجربة مجانية على فيديو من عندك." },
  { subject: "تعاون مونتاج شورتس الجيمينج", bodyText: "أهلًا، أنا مونتير من القاهرة. أقدر أطلع من فيديو طويل لقطة ليها بداية وقفلة. ده مثال من شغلي." },
  { subject: "Video editing for your channel", bodyText: "Hi! I'm a freelance video editor. Here is my portfolio. I can edit your shorts, free test edit on one video." },
  { subject: "Collaboration", bodyText: "We help creators grow your channel and increase your subscribers with our SEO services." },
  { subject: "Invitation to list your channel", bodyText: "We would like to invite you to list your channel on our marketplace for digital products for sale." },
];

const OFFERS: { subject: string; bodyText: string }[] = [
  { subject: "Sponsorship for your next video", bodyText: "We'd like to sponsor a 60-second integration. Our budget is $800." },
  { subject: "عرض شراكة (عمولة 10%)", bodyText: "أنا مؤسس تطبيق. نعرض عليك عمولة 10% على كل مشترك من جمهورك مقابل فيديو عن التطبيق." },
  { subject: "إعلان مدفوع", bodyText: "عايزين نعمل إعلان مدفوع لمتجرنا في فيديو على قناتك، ابعتلنا سعرك." },
  // A brand that also produced the ad mentions editing; the payment wins.
  { subject: "Paid partnership", bodyText: "Our video editor will send the brief. We will pay you $500 for a dedicated video about our game." },
  // Nothing about selling at all: left to the classifier.
  { subject: "Hello", bodyText: "Are you available for a call next week?" },
];

test("a creator being sold editing, thumbnails, growth or a listing is held as a service pitch", () => {
  for (const mail of PITCHES) {
    const r = detectServicePitch(mail);
    assert.equal(r.pitch, true, mail.subject);
    assert.ok(r.reasons.length > 0);
  }
});

test("a mail that says the creator would be paid is never held by this rule", () => {
  for (const mail of OFFERS) assert.equal(detectServicePitch(mail).pitch, false, mail.subject);
});

test("designers, motion and voice-over freelancers are service pitches too", () => {
  for (const mail of [
    { subject: "تعاون في تصميم الثامبنيل", bodyText: "سلام عليكم، مع حضرتك يوسف، ثامبنيل ديزاينر. لاحظت صور القناة، أقدر أحسّنها ونبني تعاون." },
    { subject: "Motion graphics for your intros", bodyText: "I make motion graphics and can improve your channel branding." },
    { subject: "تعليق صوتي", bodyText: "أنا بعمل فويس أوفر لفيديوهات اليوتيوب." },
  ]) assert.equal(detectServicePitch(mail).pitch, true, mail.subject);
});

test("a clip channel asking to re-upload or react is held, a paid offer to clip is not", () => {
  assert.equal(detectContentRequest({ subject: "", bodyText: "أنا صاحب قناة لقطات، أحب أنزل مقاطع من بثوثك مع ذكر اسمك. هل تسمح لي؟" }).pitch, true);
  assert.equal(detectContentRequest({ subject: "Reaction videos", bodyText: "Can I make reaction videos to your streams? I'll credit you." }).pitch, true);
  assert.equal(detectContentRequest({ subject: "Sponsorship", bodyText: "We'd pay you $300 for clips from your streams featuring our game." }).pitch, false);
});

test("an offer signal is a brand word in Arabic or English, wherever it is", () => {
  assert.equal(hasOfferSignal({ subject: "اعلان مدفوع لمتجر ff", bodyText: "" }), true);
  assert.equal(hasOfferSignal({ subject: "Hi", bodyText: "Paid Gaming Video Collaboration with our app" }), true);
  assert.equal(hasOfferSignal({ subject: "يارب ترد", bodyText: "محتاجك ترد عليا والله" }), false);
});
