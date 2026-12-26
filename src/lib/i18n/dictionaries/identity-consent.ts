/**
 * The consent shown before the identity camera (owner's decision in the legal
 * channel, 2026-12-26; migration 0061). English and Arabic are written out;
 * French, Spanish and German reuse the English text, like campaign.ts.
 */
export const identityConsentEn = {
  identityConsent: {
    title: "Before you take the photos",
    what: "What we collect: a photo of the front and back of your ID card or passport, and a selfie.",
    why: "Why: to confirm you are who you say you are. It is required to take deals with companies, and it gives you the Verified badge that tells companies they can trust you.",
    who: "Who sees them: only Green Light's review team.",
    where: "Where they are kept: in Green Light's private, encrypted storage, until the review.",
    deleted: "When they are deleted: as soon as the review is decided, whether you are approved or not. We keep only the result: verified or not, and the date.",
    more: "More in the",
    privacy: "Privacy Policy",
    box: "I agree that Green Light collects my ID photos and a selfie for this check.",
    needed: "Tick the box to open the camera.",
  },
};

export const identityConsentAr: typeof identityConsentEn = {
  identityConsent: {
    title: "قبل ما تصوّر",
    what: "بنجمع إيه: صورة لوش وضهر بطاقتك أو جواز سفرك، وسيلفي.",
    why: "ليه: عشان نتأكد إنك انت الشخص اللي بتقول عليه. ده شرط عشان تاخد صفقات مع الشركات، وبيديك علامة التوثيق اللي بتقول للشركات إنها تقدر تثق فيك.",
    who: "مين بيشوفها: فريق المراجعة في Green Light بس.",
    where: "بتتحفظ فين: في مساحة تخزين خاصة ومشفّرة تبع Green Light، لحد المراجعة.",
    deleted: "بتتمسح إمتى: أول ما المراجعة تخلص، سواء اتقبلت أو لأ. واللي بنحتفظ بيه النتيجة بس: موثّق ولا لأ، والتاريخ.",
    more: "تفاصيل أكتر في",
    privacy: "سياسة الخصوصية",
    box: "أوافق إن Green Light تجمع صور بطاقتي وسيلفي عشان التحقق ده.",
    needed: "علّم على المربع عشان الكاميرا تفتح.",
  },
};
