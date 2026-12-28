/**
 * Content review before posting, inside the Deal Room (v0.1.2, owner's release
 * plan, 19 January 2027). The buttons reuse the collaboration page's wording
 * (collab.c.*); these are the room's own lines. Clause 4.2 of the deal
 * contract: the company reviews within 3 working days, or the draft counts as
 * approved. English and Arabic are written out; fr/es/de reuse English.
 */
export const draftReviewEn = {
  draftReview: {
    title: "Draft review before posting",
    lead: "The creator sends the draft here first. The company approves it or asks for changes, and nothing is posted before it is approved and paid.",
    noDrafts: "No deliverables are set for this deal yet. Add them on the collaboration page.",
    feeFirst: "The creator can send drafts once the platform fee is paid.",
    reviewBy: "The company has until {date} to answer. After that the draft counts as approved.",
    deemed: "Approved automatically: the company didn't answer within 3 working days.",
    approvedOn: "Approved on {date}.",
    changesAsked: "Changes asked",
    revisions: "Round {count}",
    openDraft: "Open the draft",
  },
};

export const draftReviewAr = {
  draftReview: {
    title: "مراجعة المسودة قبل النشر",
    lead: "صانع المحتوى بيبعت المسودة هنا الأول، والشركة بتعتمدها أو بتطلب تعديل. ومفيش نشر قبل الاعتماد والدفع.",
    noDrafts: "لسه مفيش مطلوبات متحددة للصفقة دي. ضيفها من صفحة التعاون.",
    feeFirst: "صانع المحتوى يقدر يبعت المسودات بعد ما رسوم المنصة تتدفع.",
    reviewBy: "قدام الشركة لحد {date} ترد. بعدها المسودة بتتحسب معتمدة.",
    deemed: "اتعتمدت تلقائيًا: الشركة مردّتش خلال 3 أيام عمل.",
    approvedOn: "اتعتمدت يوم {date}.",
    changesAsked: "التعديل المطلوب",
    revisions: "المرة رقم {count}",
    openDraft: "افتح المسودة",
  },
};
