/**
 * Terms of Use and Privacy Policy consent (owner request, 2026-12-23): the
 * sign-up checkbox and the one-time "agree to continue" page.
 *
 * English and Arabic are written out. French, Spanish and German reuse the
 * English text for now, the same arrangement as invites.ts.
 */
export const legalConsentEn = {
  consent: {
    labelPre: "I have read and agree to the",
    terms: "Terms of Use",
    and: "and the",
    privacy: "Privacy Policy",
    newTab: "(opens in a new tab)",
    required: "Tick the box to agree to the Terms of Use and the Privacy Policy first.",
    providerHint: "Tick the box above to continue with Google or Apple.",
    gate: {
      title: "Please review our terms",
      body: "Before you continue, read and agree to Green Light's Terms of Use and Privacy Policy. We ask once, and again only if they change in a way that matters to you.",
      submit: "Agree and continue",
      saving: "Saving…",
      failed: "We couldn't save your answer. Please try again.",
      signOut: "Sign out",
    },
  },
};

export const legalConsentAr: typeof legalConsentEn = {
  consent: {
    labelPre: "قرأت وأوافق على",
    terms: "شروط الاستخدام",
    and: "و",
    privacy: "سياسة الخصوصية",
    newTab: "(تفتح في تبويب جديد)",
    required: "ضع علامة في المربع للموافقة على شروط الاستخدام وسياسة الخصوصية أولًا.",
    providerHint: "ضع علامة في المربع بالأعلى لتتمكن من المتابعة باستخدام Google أو Apple.",
    gate: {
      title: "راجِع شروطنا من فضلك",
      body: "قبل أن تكمل، اقرأ شروط الاستخدام وسياسة الخصوصية في Green Light ووافق عليهما. نطلب ذلك مرة واحدة، ولن نطلبه مجددًا إلا إذا تغيّرت الشروط تغييرًا يهمّك.",
      submit: "أوافق وأكمل",
      saving: "جارٍ الحفظ…",
      failed: "تعذّر حفظ موافقتك. حاول مرة أخرى.",
      signOut: "تسجيل الخروج",
    },
  },
};
