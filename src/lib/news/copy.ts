/**
 * Text for G's "video from today's news" card and the Settings niche card
 * (CLAUDE.md §51), Arabic first and English, like the Content Plan's own copy
 * (French, Spanish and German interfaces show the English). Pure data.
 */

export type NewsLang = "ar" | "en";
export const newsLang = (locale: string): NewsLang => (locale === "ar" ? "ar" : "en");

type CardCopy = {
  label: string;
  from: string;
  readAt: (source: string) => string;
  pictureFrom: (source: string) => string;
  videoLabel: string;
  readFull: string;
  hideFull: string;
  hook: string;
  script: string;
  add: string;
  adding: string;
  decline: string;
  declining: string;
  added: (day: string) => string;
  declined: string;
  working: string;
  noProfile: string;
  connect: string;
  doneToday: string;
  aiNote: string;
  openPlan: string;
  errors: Record<
    "no_niche" | "no_news" | "none_fits" | "ai_unavailable" | "save_failed" | "limited" | "paused" | "not_ready" | "no_profile" | "too_many" | "not_found" | "invalid",
    string
  >;
};

type SettingsCopy = {
  title: string;
  intro: string;
  auto: string;
  chosen: string;
  categories: string;
  games: string;
  save: string;
  saving: string;
  reset: string;
  saved: string;
  max: (n: number) => string;
  failed: string;
  limited: string;
  notReady: string;
  none: string;
};

const ar: { card: CardCopy; settings: SettingsCopy } = {
  card: {
    label: "فيديو من أخبار النهارده",
    from: "الخبر",
    readAt: (source) => `اقرا الخبر كامل من ${source}`,
    pictureFrom: (source) => `الصورة من ${source}`,
    videoLabel: "الفيديو اللي G كتبهولك من الخبر ده",
    readFull: "اقرا السكريبت كله",
    hideFull: "اخفي السكريبت",
    hook: "أول 15 ثانية",
    script: "السكريبت",
    add: "ضيفه لخطتي",
    adding: "بضيفه…",
    decline: "مش عايزه",
    declining: "لحظة…",
    added: (day) => `اتضاف لخطتك يوم ${day}.`,
    declined: "تمام، مش هيرجعلك تاني. G هيجيبلك خبر جديد بكرة.",
    working: "G بيقرا أخبار مجالك ويكتبلك فيديو…",
    noProfile: "G يقدر يكتبلك كل يوم فيديو جاهز من أخبار مجالك. اربط قناة يوتيوب الأول.",
    connect: "اربط قناتك",
    doneToday: "خلاص كده النهارده. G هيجيبلك خبر جديد من مجالك بكرة.",
    aiNote: "G كتب الملخص والسكريبت من عنوان الخبر ووصفه بس. راجع التفاصيل من الخبر نفسه قبل ما تصوّر.",
    openPlan: "افتح الخطة",
    errors: {
      no_niche: "G لسه مش عارف مجالك. اختاره من صفحة \"أسلوبي\" تحت \"أخبار مجالك\".",
      no_news: "مفيش خبر جديد في مجالك النهارده. G هيشوف تاني بكرة.",
      none_fits: "الأخبار النهارده مش مناسبة لقناتك. G هيشوف تاني بكرة.",
      ai_unavailable: "G مش قادر يكتب دلوقتي. جرّب تاني بعد شوية.",
      save_failed: "ماتحفظش. جرّب تاني.",
      limited: "كفاية كده النهارده. G هيجيبلك خبر جديد بكرة.",
      paused: "الكتابة بالذكاء الاصطناعي واقفة مؤقتًا النهارده. جرّب بكرة.",
      not_ready: "الميزة دي لسه بتتجهز.",
      no_profile: "اربط قناة يوتيوب الأول عشان G يكتب بأسلوبك.",
      too_many: "خطتك مليانة الشهر ده. فضّي يوم وجرّب تاني.",
      not_found: "الاقتراح ده اتقفل خلاص.",
      invalid: "الطلب ماوصلش. جرّب تاني.",
    },
  },
  settings: {
    title: "أخبار مجالك",
    intro: "G بيجيبلك كل يوم أخبار من المجالات والألعاب دي بس، ويكتبلك منها فيديو بأسلوبك.",
    auto: "اتحددت تلقائي من قناتك وملفك. تقدر تغيّرها.",
    chosen: "إنت اللي اخترتها.",
    categories: "المجالات",
    games: "الألعاب",
    save: "احفظ",
    saving: "بحفظ…",
    reset: "رجّعها تلقائي",
    saved: "اتحفظت.",
    max: (n) => `تقدر تختار لحد ${n}.`,
    failed: "ماتحفظتش. جرّب تاني.",
    limited: "استنى شوية وجرّب تاني.",
    notReady: "الميزة دي لسه بتتجهز.",
    none: "لسه مفيش مجال. اختار واحد على الأقل.",
  },
};

const en: { card: CardCopy; settings: SettingsCopy } = {
  card: {
    label: "A video from today's news",
    from: "The news",
    readAt: (source) => `Read the full story at ${source}`,
    pictureFrom: (source) => `Picture: ${source}`,
    videoLabel: "The video G wrote you from this story",
    readFull: "Read the full script",
    hideFull: "Hide the script",
    hook: "First 15 seconds",
    script: "Script",
    add: "Add to my plan",
    adding: "Adding…",
    decline: "Not interested",
    declining: "One moment…",
    added: (day) => `Added to your plan on ${day}.`,
    declined: "Got it, you won't see it again. G will bring new news tomorrow.",
    working: "G is reading your niche's news and writing you a video…",
    noProfile: "Every day G can write you a ready video from your niche's news. Connect a YouTube channel first.",
    connect: "Connect your channel",
    doneToday: "That's it for today. G will bring fresh news from your niche tomorrow.",
    aiNote: "G wrote the summary and script from the headline and its description only. Check the details in the article before you film.",
    openPlan: "Open the plan",
    errors: {
      no_niche: "G doesn't know your niche yet. Pick it on the My style page under \"News for your niche\".",
      no_news: "No new news in your niche today. G will look again tomorrow.",
      none_fits: "Today's news doesn't suit your channel. G will look again tomorrow.",
      ai_unavailable: "G can't write right now. Try again in a little while.",
      save_failed: "We couldn't save that. Try again.",
      limited: "That's enough for today. G will bring new news tomorrow.",
      paused: "AI writing is paused for today. Try tomorrow.",
      not_ready: "This feature isn't switched on yet.",
      no_profile: "Connect a YouTube channel first so G writes in your style.",
      too_many: "Your plan is full this month. Free a day and try again.",
      not_found: "This suggestion is already closed.",
      invalid: "That didn't go through. Try again.",
    },
  },
  settings: {
    title: "News for your niche",
    intro: "Every day G brings you news from these niches and games only, and writes you a video from it in your style.",
    auto: "Detected from your channel and profile. You can change them.",
    chosen: "You chose these.",
    categories: "Niches",
    games: "Games",
    save: "Save",
    saving: "Saving…",
    reset: "Back to automatic",
    saved: "Saved.",
    max: (n) => `You can pick up to ${n}.`,
    failed: "Not saved. Try again.",
    limited: "Wait a moment and try again.",
    notReady: "This feature isn't switched on yet.",
    none: "No niche yet. Pick at least one.",
  },
};

export const NEWS_COPY: Record<NewsLang, { card: CardCopy; settings: SettingsCopy }> = { ar, en };
