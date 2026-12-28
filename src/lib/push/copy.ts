/**
 * Push notification copy. Unlike the in-app notifications (whose wording is
 * rendered from dictionaries at read time, §19), a push payload must carry its
 * final text, so it is baked here — in the recipient's language when we know
 * it (profiles.primary_language), Arabic-first for the MENA market, English
 * otherwise. Pure and tested; no secrets, no user data beyond what's passed.
 */

export type PushLang = "ar" | "en";
export type PushCopy = { title: string; body: string };

export function pushLang(primaryLanguage: string | null | undefined): PushLang {
  const v = (primaryLanguage ?? "").toLowerCase();
  return v.startsWith("ar") || /[؀-ۿ]/.test(v) ? "ar" : "en";
}

export function newDealCopy(lang: PushLang): PushCopy {
  return lang === "ar"
    ? { title: "صفقة جديدة 🎯", body: "وصلك عرض رعاية جديد — افتح الصندوق للتفاصيل." }
    : { title: "New sponsorship offer 🎯", body: "A new offer just landed — open your inbox." };
}

/** Gmail is waiting for the creator to approve forwarding. Names no address: the text is fixed. */
export function forwardingConfirmationCopy(lang: PushLang): PushCopy {
  return lang === "ar"
    ? { title: "خطوة أخيرة لربط Gmail ✉️", body: "وصل طلب تأكيد إعادة التوجيه. افتح صندوق الصفقات ووافق عليه." }
    : { title: "One last step to link Gmail ✉️", body: "Your forwarding request arrived. Open your Deal Inbox to approve it." };
}

export function newMessageCopy(lang: PushLang): PushCopy {
  return lang === "ar"
    ? { title: "رسالة جديدة 💬", body: "وصلتك رسالة جديدة في إحدى صفقاتك." }
    : { title: "New message 💬", body: "You have a new message on one of your deals." };
}

const STATUS_AR: Record<string, string> = {
  negotiating: "بدأ التفاوض على صفقتك.",
  agreed: "تم الاتفاق على صفقتك ✅",
  paid: "تم تحديد صفقتك كمدفوعة 💰",
  disputed: "فيه نزاع على صفقتك — راجعها.",
  new: "في تحديث على صفقتك.",
};
const STATUS_EN: Record<string, string> = {
  negotiating: "Negotiation started on your deal.",
  agreed: "Your deal is now agreed ✅",
  paid: "Your deal was marked paid 💰",
  disputed: "Your deal is disputed — take a look.",
  new: "There's an update on your deal.",
};

export function dealStatusCopy(lang: PushLang, status: string): PushCopy {
  const body = (lang === "ar" ? STATUS_AR : STATUS_EN)[status] ?? (lang === "ar" ? STATUS_AR.new : STATUS_EN.new);
  return { title: lang === "ar" ? "تحديث على صفقتك" : "Deal update", body };
}

export function dailySuggestionCopy(lang: PushLang, idea: string): PushCopy {
  return {
    title: lang === "ar" ? "فكرة محتوى النهارده 💡" : "Today's content idea 💡",
    body: idea,
  };
}

/**
 * The morning follow-up reminder (v0.1.2). Fixed text and a count only: no
 * name, address, amount or link, because a push shows on a lock screen.
 */
export function followUpReminderCopy(lang: PushLang, count: number): PushCopy {
  if (lang === "ar") {
    return {
      title: "فيه حاجات مستنياك ⏰",
      body: count === 1 ? "حاجة واحدة في صفقاتك مستنية ردك أو ميعادها قرّب. افتح Green Light." : `${count} حاجات في صفقاتك مستنية ردك أو ميعادها قرّب. افتح Green Light.`,
    };
  }
  return {
    title: "Things are waiting for you ⏰",
    body: count === 1 ? "One thing in your deals needs an answer or is due soon. Open Green Light." : `${count} things in your deals need an answer or are due soon. Open Green Light.`,
  };
}
