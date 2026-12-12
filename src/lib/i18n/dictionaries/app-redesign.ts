/**
 * The in-app redesign with G (owner-approved, 2026-12-12): G's one-line page
 * tips, the shell greeting and the sign-in panel.
 *
 * English and Arabic are written out. French, Spanish and German reuse the
 * English text for now, the same arrangement as growth-pages.ts.
 */
export const appRedesignEn = {
  appShell: {
    morning: "Good morning",
    afternoon: "Good afternoon",
    evening: "Good evening",
    greetSep: ", ",
    tipsOn: "Page tips from G are on",
    tipsOff: "Page tips from G are off",
    hideTip: "Hide this tip",
    muteTips: "Stop page tips",
    unmuteTips: "Show page tips",
    askAbout: "Ask G about this page",
    rail: {
      title: "G is here",
      line: "Stuck on a page? Ask me and I'll explain it.",
      cta: "Ask G",
    },
    tips: {
      dashboard: "This is your overview. Anything that needs you today is at the top.",
      onboarding: "Finish these steps once and your offers get checked against real numbers.",
      inbox: "Every sponsor email lands here with a signal and a fair price.",
      dealRoom: "This is the deal room. Contact details are hidden, so keep talking here.",
      discover: "Filter creators by category, country and verified numbers.",
      opportunities: "Briefs from companies that fit your channel show up here.",
      briefs: "Write what you need once, and I match creators to it.",
      shortlists: "Keep the creators you are weighing side by side here.",
      collaborations: "Each agreed deal moves here until it is delivered and paid.",
      analyzer: "Paste an offer and I price it and check the company behind it.",
      mediaKit: "Verified numbers show a badge. Typed-in numbers stay labelled.",
      portfolio: "Show past work so companies can see what you make.",
      contentPlan: "Ideas and scripts drawn from your own channel, one day at a time.",
      content: "Your recent uploads and how each one did.",
      notifications: "Everything that changed since you were last here.",
      settings: "Your profile, sign-in and alerts live here.",
      wallet: "Payments for deals are held here until delivery.",
      subscription: "Your plan and what it includes.",
      support: "Tell us what went wrong and our team gets back to you.",
      team: "Invite the people who work on deals with you.",
      pricing: "What each plan includes, side by side.",
      download: "Install Green Light on your phone for alerts on new offers.",
      admin: "Admin tools. Changes here affect other people's accounts, so check twice.",
      fallback: "Ask me anything about this page.",
    },
  },
  authPanel: {
    gLine: "Hi, I'm G. Sign in and I'll walk you through your offers.",
    points: {
      price: "A fair price on every offer",
      signal: "A green, yellow or red signal with the reasons",
      private: "Your phone and email stay hidden",
    },
  },
};

export const appRedesignAr: typeof appRedesignEn = {
  appShell: {
    morning: "صباح الخير",
    afternoon: "مساء الخير",
    evening: "مساء الخير",
    greetSep: "، ",
    tipsOn: "نصائح G للصفحات شغالة",
    tipsOff: "نصائح G للصفحات متوقفة",
    hideTip: "إخفاء النصيحة",
    muteTips: "إيقاف نصائح الصفحات",
    unmuteTips: "إظهار نصائح الصفحات",
    askAbout: "اسأل G عن هذه الصفحة",
    rail: {
      title: "G معاك",
      line: "محتار في صفحة؟ اسألني وأنا أشرحها لك.",
      cta: "اسأل G",
    },
    tips: {
      dashboard: "هذه نظرتك العامة. أي شيء يحتاجك اليوم تجده في الأعلى.",
      onboarding: "أكمل هذه الخطوات مرة واحدة، وتُفحص عروضك على أرقام حقيقية.",
      inbox: "كل إيميل رعاية يصل هنا ومعه إشارة وسعر عادل.",
      dealRoom: "هذه غرفة الصفقة. بيانات التواصل مخفية، فأكملوا الحديث هنا.",
      discover: "صفِّ صناع المحتوى حسب المجال والدولة والأرقام الموثّقة.",
      opportunities: "طلبات الشركات المناسبة لقناتك تظهر هنا.",
      briefs: "اكتب ما تحتاجه مرة واحدة، وأنا أرشّح لك صناع المحتوى المناسبين.",
      shortlists: "احتفظ هنا بصناع المحتوى الذين تقارن بينهم.",
      collaborations: "كل صفقة متفق عليها تنتقل هنا حتى التسليم والدفع.",
      analyzer: "الصق عرضًا، وأنا أسعّره وأفحص الشركة التي خلفه.",
      mediaKit: "الأرقام الموثّقة عليها علامة، والأرقام المكتوبة يدويًا تبقى موسومة.",
      portfolio: "اعرض أعمالك السابقة لترى الشركات ما تقدمه.",
      contentPlan: "أفكار وسكربتات مأخوذة من قناتك أنت، يومًا بيوم.",
      content: "آخر ما نشرته وأداء كل واحد منها.",
      notifications: "كل ما تغيّر منذ آخر زيارة لك.",
      settings: "ملفك وتسجيل الدخول والتنبيهات هنا.",
      wallet: "مدفوعات الصفقات محفوظة هنا حتى التسليم.",
      subscription: "خطتك وما تشمله.",
      support: "اكتب لنا ما حدث، وسيرد عليك فريقنا.",
      team: "ادعُ الأشخاص الذين يعملون معك على الصفقات.",
      pricing: "ما تشمله كل خطة، جنبًا إلى جنب.",
      download: "ثبّت Green Light على هاتفك لتصلك تنبيهات العروض الجديدة.",
      admin: "أدوات الإدارة. أي تغيير هنا يمس حسابات آخرين، فراجعه مرتين.",
      fallback: "اسألني أي شيء عن هذه الصفحة.",
    },
  },
  authPanel: {
    gLine: "أهلًا، أنا G. سجّل دخولك وأنا أمشي معك في عروضك.",
    points: {
      price: "سعر عادل لكل عرض",
      signal: "إشارة خضراء أو صفراء أو حمراء مع الأسباب",
      private: "رقمك وبريدك يبقيان مخفيين",
    },
  },
};
