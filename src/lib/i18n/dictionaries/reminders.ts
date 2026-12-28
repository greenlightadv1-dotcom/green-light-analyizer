/**
 * Follow-up reminders (v0.1.2, owner's release plan, 19 January 2027): the
 * dashboard panel. lib/reminders/rules.ts picks the kind. English and Arabic
 * are written out; French, Spanish and German reuse English.
 */
export const remindersEn = {
  reminders: {
    title: "Waiting for you",
    lead: "Offers waiting for your reply and deal dates coming up. A notification each morning if your notifications are on.",
    open: "Open",
    overdue: "Late",
    kind: {
      reply_waiting: "{label} is waiting for your reply",
      reply_waiting_inapp: "A deal is waiting for your reply",
      draft_review: "Review the draft “{label}”",
      draft_due: "Send the draft “{label}”",
      fee_due: "Pay the platform fee for “{label}”",
      payment_due: "Pay the creator for “{label}”",
      confirm_receipt: "Confirm the payment for “{label}” arrived",
      publish: "Publish the content for “{label}”",
    },
    when: {
      since: "Since {date}",
      draft_review: "By {date}. After that it counts as approved.",
      draft_due: "Delivery date {date}",
      payment_due: "By {date}",
      confirm_receipt: "By {date}. After that it counts as received.",
    },
    more: "{count} more",
  },
};

export const remindersAr = {
  reminders: {
    title: "مستنياك",
    lead: "العروض اللي مستنية ردك ومواعيد صفقاتك اللي قرّبت. وهيجيلك إشعار كل صبح لو الإشعارات مفعّلة.",
    open: "افتح",
    overdue: "متأخر",
    kind: {
      reply_waiting: "{label} مستني ردك",
      reply_waiting_inapp: "فيه صفقة مستنية ردك",
      draft_review: "راجع المسودة «{label}»",
      draft_due: "ابعت المسودة «{label}»",
      fee_due: "ادفع رسوم المنصة لـ«{label}»",
      payment_due: "حوّل لصانع المحتوى فلوس «{label}»",
      confirm_receipt: "أكّد إن فلوس «{label}» وصلت",
      publish: "انشر محتوى «{label}»",
    },
    when: {
      since: "من {date}",
      draft_review: "قبل {date}. بعدها بتتحسب معتمدة.",
      draft_due: "ميعاد التسليم {date}",
      payment_due: "قبل {date}",
      confirm_receipt: "قبل {date}. بعدها بتتحسب واصلة.",
    },
    more: "و{count} كمان",
  },
};
