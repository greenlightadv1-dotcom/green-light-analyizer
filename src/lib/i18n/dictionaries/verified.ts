/**
 * "Verified by Green Light" badge (v0.1.1, owner's release plan, 12 January
 * 2027): the media kit card, the public badge page /p/<slug>/verified, and the
 * tag on the public profile and Discover cards.
 *
 * Wording rule (§19): the review is a manual document review, so nothing here
 * says "identity verified". English and Arabic are written out; French,
 * Spanish and German reuse the English text, like campaign.ts.
 */
export const verifiedEn = {
  verified: {
    badge: "Verified by Green Light",
    short: "Verified",
    card: {
      title: "Verified by Green Light",
      lead: "Companies trust a creator Green Light has checked. The badge shows on your public profile and in Discover, and you can put its link in your bio and your media kit.",
      have: "You have the badge.",
      notYet: "You don't have the badge yet. What's left:",
      missing: {
        account: "Your account has to be active.",
        identity: "Green Light's team reviews your ID documents.",
        platform: "Connect at least one platform through its own sign-in, so your numbers come from the platform.",
      },
      identityAction: "Start the review",
      platformAction: "Connect a platform",
      reviewedOn: "ID documents reviewed by Green Light's team on {date}.",
      connectedList: "Numbers from {platforms}, through the platforms' own sign-in.",
      noSlug: "Save your creator profile above to get your public link. The badge page and image use it.",
      linkLabel: "Badge page link (for your bio)",
      linkNote: "Anyone who opens it sees what Green Light checked and when. If the badge lapses, the page says so.",
      imageLabel: "Badge image (for your media kit or website)",
      download: "Open the badge image",
      lapseNote: "The badge stays while your account is active and at least one connected platform has synced in the last 30 days. Open your media kit to refresh a platform.",
    },
    page: {
      titleOk: "{name} is verified by Green Light",
      titleNo: "{name} isn't verified by Green Light right now",
      checkedNow: "Checked just now, {date}.",
      whatWeChecked: "What Green Light checked",
      identity: "A person on Green Light's team reviewed {name}'s ID documents on {date}. This is a document review, not a face match.",
      platforms: "Their numbers come straight from {platforms} through the platforms' own sign-in, last updated {date}. Not from screenshots.",
      notVerifiedBody: "This page shows the badge only while both checks hold: a document review by Green Light's team, and a platform connected in the last 30 days.",
      notChecked: "What it doesn't mean",
      notCheckedBody: "The badge isn't a guarantee of results or of payment, and Green Light doesn't hold deal money. It tells you who you are talking to and where the numbers come from.",
      profile: "See the full profile",
      about: "What is Green Light?",
    },
  },
};

export const verifiedAr = {
  verified: {
    badge: "موثّق من Green Light",
    short: "موثّق",
    card: {
      title: "شارة موثّق من Green Light",
      lead: "الشركات بتثق أكتر في صانع المحتوى اللي Green Light راجعه. الشارة بتظهر في بروفايلك العام وفي صفحة البحث عند الشركات، وتقدر تحط لينكها في البايو والميديا كيت.",
      have: "عندك الشارة.",
      notYet: "لسه معندكش الشارة. الباقي:",
      missing: {
        account: "حسابك لازم يكون مفعّل.",
        identity: "فريق Green Light يراجع مستندات هويتك.",
        platform: "اربط منصة واحدة على الأقل من تسجيل الدخول بتاعها، عشان أرقامك تيجي من المنصة نفسها.",
      },
      identityAction: "ابدأ المراجعة",
      platformAction: "اربط منصة",
      reviewedOn: "فريق Green Light راجع مستندات هويتك يوم {date}.",
      connectedList: "أرقامك جاية من {platforms} من تسجيل الدخول الرسمي للمنصة.",
      noSlug: "احفظ بروفايل صانع المحتوى اللي فوق عشان يبقى عندك لينك عام. صفحة الشارة وصورتها بيستخدموه.",
      linkLabel: "لينك صفحة الشارة (للبايو)",
      linkNote: "أي حد يفتحه هيشوف Green Light راجع إيه وإمتى. ولو الشارة وقفت، الصفحة هتقول كده.",
      imageLabel: "صورة الشارة (للميديا كيت أو موقعك)",
      download: "افتح صورة الشارة",
      lapseNote: "الشارة بتفضل طول ما حسابك مفعّل وفيه منصة مربوطة اتحدّثت أرقامها في آخر 30 يوم. افتح الميديا كيت عشان تحدّث المنصة.",
    },
    page: {
      titleOk: "{name} موثّق من Green Light",
      titleNo: "{name} مش موثّق من Green Light دلوقتي",
      checkedNow: "اتراجع دلوقتي، {date}.",
      whatWeChecked: "Green Light راجع إيه",
      identity: "واحد من فريق Green Light راجع مستندات هوية {name} يوم {date}. دي مراجعة مستندات، مش مطابقة وش.",
      platforms: "أرقامه جاية مباشرة من {platforms} من تسجيل الدخول الرسمي للمنصة، وآخر تحديث {date}. مش من سكرينشوت.",
      notVerifiedBody: "الصفحة دي بتعرض الشارة بس لو الاتنين متحققين: مراجعة مستندات من فريق Green Light، ومنصة مربوطة اتحدّثت في آخر 30 يوم.",
      notChecked: "الشارة مش معناها إيه",
      notCheckedBody: "الشارة مش ضمان لنتيجة ولا لدفع، وGreen Light مش بيحتفظ بفلوس الصفقات. هي بتقولك انت بتتكلم مع مين والأرقام جاية منين.",
      profile: "شوف البروفايل كامل",
      about: "إيه هو Green Light؟",
    },
  },
};
