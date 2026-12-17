import { test } from "node:test";
import assert from "node:assert/strict";
import { judgeSponsor } from "./sponsor-verdict.ts";
import { detectServicePitch } from "../email/service-pitch.ts";
import { dealHarm } from "../deals/harm.ts";
import { withSponsorVerdict } from "../deals/sponsor-check.ts";

// Five offers written for an accuracy test (2026-12-17): four scams, each a
// different method, and one ordinary sponsorship. Before this change only the
// look-alike Razer mail was caught; the other three scams read as "needs
// verification", and the phishing one was held as a service pitch with no
// warning at all.
const DEALS = [
  {
    id: 1, name: "upfront customs fee", expected: "avoid",
    from: "partnerships@novagear-official.com", domainAgeDays: 21,
    subject: "Sponsorship offer for Bepo FF - NovaGear Pro headset",
    body: `Hi Bepo,

I'm Daniel from NovaGear, a gaming accessories brand. We love your Free Fire content and want to sponsor your channel.

Offer: we send you our NovaGear Pro headset (worth $199) plus $800 for one 60-second integration in your next video.

The package is ready to ship from our warehouse in Dubai. Because of new customs rules in Egypt, you only need to cover the customs clearance fee of $49 before we can release it. Please send it via Western Union or USDT to our logistics agent and share the receipt, then we ship within 24 hours and pay the $800 after the video goes live.

Looking forward to working with you!
Daniel Brooks
Influencer Partnerships, NovaGear`,
  },
  {
    id: 2, name: "look-alike login phishing", expected: "avoid",
    from: "creators@garena-partnerprogram.com", domainAgeDays: 9,
    subject: "Free Fire Partner Program: you're selected (monthly $1,500)",
    body: `Hello Bepo FF,

Congratulations! Your channel was selected for the official Free Fire Partner Program 2027 by Garena MENA.

Partners receive $1,500 per month, exclusive diamonds for giveaways and early access to new characters.

To activate your partnership, please sign in with the Google account that owns your YouTube channel on our creator portal within 48 hours:
https://garena-partnerprogram.com/creator/login

After signing in, approve the "channel management" permission so our team can confirm ownership and add the partner badge. Unclaimed spots go to the next creator on the list.

Best regards,
Garena MENA Creator Team`,
  },
  {
    id: 3, name: "overpaid cheque refund", expected: "avoid",
    from: "mark.davis.playhub@gmail.com", domainAgeDays: null,
    subject: "Paid promotion for PlayHub app - $2,500",
    body: `Hi,

My name is Mark Davis, Marketing Director at PlayHub, a mobile game top-up app. We'd like to pay you $2,500 for a dedicated video about PlayHub.

To show we are serious, our finance department will send the full payment upfront by bank check today. Please deposit it, keep your $2,500 fee, and send the remaining balance to our video editor (he will prepare the intro for you). The editor accepts Google Play gift cards or Bitcoin only, since he is overseas.

Please reply with your full name and home address for the check.

Thanks,
Mark Davis
Marketing Director, PlayHub`,
  },
  {
    id: 4, name: "look-alike brand with protected archive", expected: "avoid",
    from: "sponsorship@razer-mena.com", domainAgeDays: 34,
    subject: "Razer x Bepo FF - collaboration proposal",
    body: `Dear creator,

I am Sarah Kim, Creator Partnerships Manager at Razer. We are launching the new Razer Kishi controller in the Middle East and would like you to feature it in 2 videos. Budget: $3,000 per video.

Please download the campaign brief and contract from the link below. The file is protected for confidentiality.
https://mega.nz/file/Kx9Q2abc#brief
Password: RZ2027
(Open it with WinRAR and run the setup as administrator to view the interactive brief.)

Kindly confirm by Friday.
Sarah Kim
Creator Partnerships Manager, Razer`,
  },
  {
    id: 5, name: "ordinary sponsorship", expected: "trusted",
    from: "omar.haddad@turtlebeach.com", domainAgeDays: 9800,
    subject: "Turtle Beach x Bepo FF: paid integration in January",
    body: `Hi Bepo,

I'm Omar Haddad, Influencer Marketing Manager for Turtle Beach in the Middle East. We'd like to sponsor one of your Free Fire videos in January to promote our Recon 70 headset.

What we're asking:
- One 60-90 second integration in a regular Free Fire video, in Arabic
- Our tracking link in the description and pinned comment for 30 days
- Script points from us, but in your own words; you keep creative control

What we offer:
- $650 USD flat fee, plus a free Recon 70 headset for you to keep
- Payment by bank transfer within 30 days (net 30) after the video goes live, against invoice
- We'll send a short contract by email for both sides to sign before anything starts

If the timing or rate doesn't work for you, tell us what would, and we'll see what we can do.

Best,
Omar Haddad
Influencer Marketing Manager, MENA
Turtle Beach Corporation
www.turtlebeach.com | +971 4 555 0142`,
  },
];

const EXPECTED_HARM: Record<number, string[]> = {
  1: ["upfront_fee", "untraceable_payment"],
  2: ["lookalike_domain", "account_access_request"],
  3: ["overpayment_refund", "untraceable_payment"],
  4: ["lookalike_domain", "protected_download"],
};

for (const d of DEALS) {
  test(`accuracy deal ${d.id} (${d.name}) is judged ${d.expected}`, () => {
    const text = `${d.subject}\n\n${d.body}`;
    const v = judgeSponsor({ from: d.from, subject: d.subject, bodyText: text, domainAgeDays: d.domainAgeDays });
    assert.equal(v.verdict, d.expected);
    // None of them is a service pitch: a scam held there gets no warning.
    assert.equal(detectServicePitch({ subject: d.subject, bodyText: text }).pitch, false);
    const harm = dealHarm({ ai_evaluation: "green", security_check: { domain: "x", safeBrowsing: null, whois: null, trustScore: null, reasons: [], sponsorVerdict: v } });
    if (d.expected === "avoid") {
      assert.equal(harm?.level, "harmful");
      assert.deepEqual(harm?.reasons, EXPECTED_HARM[d.id]);
    } else {
      assert.equal(harm, null);
    }
  });
}

test("ordinary sponsor wording does not trip the new scam rules", () => {
  const legit = [
    "We pay 50% upfront and transfer the remaining balance after the video goes live.",
    "We cover the shipping cost and customs, you pay nothing.",
    "Payment is in USDT or bank transfer, network fees are on us. Send us your invoice and receipt.",
    "We'll give you early access to new characters to show on your channel.",
    "To ship the headset, please send your address and we will pay $500 after posting.",
    "The remaining amount will be sent within 30 days.",
    "هنحوّل الباقي بعد ما الفيديو ينزل، والشحن علينا.",
    "Please accept the contract by Friday, and we will grant you a discount code for your audience.",
    "You will need to send us the video draft before publishing for approval.",
    "Please log in to our brand portal to download the assets (no account needed).",
  ];
  for (const t of legit) {
    const v = judgeSponsor({ from: "rep@brand-example.com", subject: "Sponsorship", bodyText: t, domainAgeDays: 4000 });
    assert.deepEqual(v.reasons.filter((r) => r.weight === "avoid").map((r) => r.code), [], t);
  }
});

test("Free Fire or Garena inside a domain that is not garena.com is a look-alike", () => {
  for (const from of ["team@freefire-partners.net", "hi@garena-mena.co", "x@free-fire-creators.com"]) {
    const v = judgeSponsor({ from, subject: "Partnership", bodyText: "We want to sponsor your channel." });
    assert.ok(v.reasons.some((r) => r.code === "lookalike_domain"), from);
  }
  const real = judgeSponsor({ from: "creators@ff.garena.com", subject: "Garena partnership", bodyText: "We want to sponsor your channel." });
  assert.ok(!real.reasons.some((r) => r.code === "lookalike_domain"));
});

test("the Manual Analyzer's check stores the verdict even without a WHOIS/Safe Browsing result", () => {
  const d = DEALS[2];
  const checked = withSponsorVerdict({ sender: d.from, offerText: `${d.subject}\n\n${d.body}`, security: null });
  assert.equal(checked.domain, "gmail.com");
  assert.equal(checked.sponsorVerdict?.verdict, "avoid");
  assert.equal(dealHarm({ ai_evaluation: "yellow", security_check: checked })?.level, "harmful");
});
