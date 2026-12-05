/**
 * Invented mail for the newsletter filter and intake tests. Shaped like the
 * real cases that created bogus deals (a creator-product newsletter and a
 * Black Friday promo), plus two genuine personal offers that must still work.
 * No real person, address or brand copy.
 */

export type MailFixture = {
  from: string;
  subject: string;
  text: string;
  headers: Record<string, string>;
};

/** A product newsletter from a creative-tools company, sent to a creators list. */
export const SUNO_STYLE: MailFixture = {
  from: "Suno <hello@creators.suno.example>",
  subject: "What's new for creators this month",
  headers: {
    "list-unsubscribe": "<https://creators.suno.example/unsub?u=1>",
    "list-id": "<creators.suno.example>",
    precedence: "bulk",
  },
  text: [
    "What's new for creators",
    "",
    "New v4.5 model, longer songs and a faster editor.",
    "Pro plan: $8.00 per month. Premier: $24 per month.",
    "Join our creators programme and share your best tracks.",
    "",
    "Read the full update",
    "",
    "View this email in your browser",
    "You are receiving this because you signed up for creator updates.",
    "Unsubscribe | Manage preferences",
    "Privacy Policy | Terms of Service",
    "© 2026 Suno Inc. All rights reserved.",
  ].join("\n"),
};

/** A Black Friday promo from a VPN brand's news subdomain. */
export const EXPRESSVPN_STYLE: MailFixture = {
  from: "ExpressVPN <hello@news.expressvpn.example>",
  subject: "Black Friday: 4 extra months free + save 61%",
  headers: {
    "list-unsubscribe": "<https://news.expressvpn.example/u/abc>",
    precedence: "bulk",
  },
  text: [
    "BLACK FRIDAY SALE ENDS SOON",
    "Get ExpressVPN from $4.54/mo and save 61%",
    "Limited time offer. Shop now and claim 4 extra months.",
    "Don't miss out on the biggest deal of the year.",
    "30-day money-back guarantee.",
    "",
    "View this email in your browser",
    "Unsubscribe",
    "Manage your subscription",
    "Privacy Policy",
    "© 2026 Express Co. All rights reserved.",
  ].join("\n"),
};

/** The same promo with every header stripped, as a forwarding copy may arrive. */
export const EXPRESSVPN_NO_HEADERS: MailFixture = { ...EXPRESSVPN_STYLE, headers: {} };

/** A genuine cold-outreach sponsorship offer in English, from an agency with a normal footer. */
export const PERSONAL_EN: MailFixture = {
  from: "Layla Hassan <layla@brightwave-agency.example>",
  subject: "Sponsored video for Karim Plays: dedicated integration",
  headers: { "mime-version": "1.0" },
  text: [
    "Hi Karim,",
    "",
    "I'm Layla from Brightwave. We watched your Elden Ring challenge video and think our new gaming headset would suit your audience.",
    "We'd like to sponsor one dedicated video on your channel. Our budget is $1,200 for the video, paid within 30 days of publishing.",
    "Could you share your availability and rate card?",
    "",
    "Best,",
    "Layla Hassan",
    "Partnerships Manager, Brightwave",
    "https://brightwave-agency.example",
    "",
    "Unsubscribe from our outreach",
    "Privacy Policy",
    "© 2026 Brightwave. All rights reserved.",
  ].join("\n"),
};

/** A genuine personal offer in Arabic, with the amount in Arabic-Indic digits. */
export const PERSONAL_AR: MailFixture = {
  from: "سارة <sara@najm-media.example>",
  subject: "عرض رعاية لقناتك",
  headers: { "mime-version": "1.0" },
  text: [
    "مرحباً كريم،",
    "",
    "أنا سارة من شركة نجم ميديا. شاهدنا فيديوهاتك ونود التعاون معك على فيديو مخصص عن تطبيقنا الجديد.",
    "ميزانيتنا لهذا الفيديو ٨٠٠ دولار، والدفع بعد النشر بأسبوع.",
    "هل يناسبك أن نرسل لك تفاصيل الحملة؟",
    "",
    "تحياتي،",
    "سارة",
  ].join("\n"),
};
