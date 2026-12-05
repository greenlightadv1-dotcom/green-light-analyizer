/**
 * Content Plan interface text, Arabic first and English. The app's five-language
 * dictionaries stay out of this feature on purpose: it is new, bilingual by
 * request, and a French, Spanish or German interface shows the English here.
 * Pure data, so the error messages can be unit-tested for completeness.
 */

export type PlanLang = "ar" | "en";
export const planLang = (locale: string): PlanLang => (locale === "ar" ? "ar" : "en");

/** Every refusal a plan action can return, so the client can word it in the user's language. */
export type PlanErrorCode =
  | "invalid"
  | "too_long"
  | "not_found"
  | "no_profile"
  | "paused"
  | "limit_minute"
  | "limit_day_month"
  | "limit_day_section"
  | "ai_unavailable"
  | "empty"
  | "too_many"
  | "save_failed"
  | "rate_write";

export const ERROR_CODES: readonly PlanErrorCode[] = [
  "invalid", "too_long", "not_found", "no_profile", "paused", "limit_minute", "limit_day_month",
  "limit_day_section", "ai_unavailable", "empty", "too_many", "save_failed", "rate_write",
];

type Copy = {
  title: string;
  subtitle: string;
  generateMonth: string;
  generating: string;
  aiNote: string;
  policyLink: string;
  addIdea: string;
  today: string;
  prev: string;
  next: string;
  weekdays: string[];
  weekdaysShort: string[];
  months: string[];
  moreItems: (n: number) => string;
  noProfileTitle: string;
  noProfileBody: string;
  noProfileLink: string;
  generatedN: (n: number) => string;
  back: string;
  dayHeading: string;
  noItemsDay: string;
  modeAi: string;
  modeManual: string;
  fillAll: string;
  filling: string;
  regenerate: string;
  working: string;
  saving: string;
  saved: string;
  deleteItem: string;
  confirmDelete: string;
  sourceAi: string;
  sourceManual: string;
  newsUsed: string;
  styleTitlesOnly: string;
  styleNone: string;
  fields: { title: string; idea: string; hook: string; scenes: string; script: string; thumbnail: string; status: string };
  placeholders: { title: string; idea: string; hook: string; script: string; thumbnail: string };
  scene: { see: string; say: string; seconds: string; add: string; remove: string; up: string; down: string; n: (i: number) => string };
  status: Record<"idea" | "drafting" | "ready" | "published", string>;
  errors: Record<PlanErrorCode, string>;
};

const ar: Copy = {
  title: "خطة المحتوى",
  subtitle: "خطّط فيديوهاتك على التقويم، وجهّز كل فكرة من العنوان إلى السكريبت.",
  generateMonth: "ولّد خطة الشهر بالذكاء الاصطناعي",
  generating: "جارٍ إعداد الخطة…",
  aiNote: "الاقتراحات من إنتاج الذكاء الاصطناعي وتُحفظ في حسابك بشكل خاص، وأنت المسؤول عمّا تنشره.",
  policyLink: "سياسة الخصوصية",
  addIdea: "أضف فكرة",
  today: "اليوم",
  prev: "الشهر السابق",
  next: "الشهر التالي",
  weekdays: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
  weekdaysShort: ["أحد", "اثن", "ثلا", "أرب", "خمس", "جمع", "سبت"],
  months: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  moreItems: (n) => `+${n} أخرى`,
  noProfileTitle: "اربط قناتك",
  noProfileBody: "اربط قناة يوتيوب من صفحة ملف الميديا ليخطّط الذكاء الاصطناعي لمحتوى قناتك أنت. تقدر تستخدم الوضع اليدوي من الآن.",
  noProfileLink: "افتح ملف الميديا",
  generatedN: (n) => `تمت إضافة ${n} فكرة إلى التقويم.`,
  back: "العودة إلى التقويم",
  dayHeading: "غرفة تحضير الفكرة",
  noItemsDay: "لا توجد أفكار في هذا اليوم بعد.",
  modeAi: "ذكاء اصطناعي",
  modeManual: "يدوي",
  fillAll: "املأ كل شيء بالذكاء الاصطناعي",
  filling: "جارٍ الإعداد…",
  regenerate: "ولّد بالذكاء الاصطناعي",
  working: "جارٍ العمل…",
  saving: "جارٍ الحفظ…",
  saved: "تم الحفظ",
  deleteItem: "احذف الفكرة",
  confirmDelete: "حذف هذه الفكرة نهائياً؟",
  sourceAi: "من الذكاء الاصطناعي",
  sourceManual: "يدوي",
  newsUsed: "أخبار استُخدمت كسياق",
  styleTitlesOnly: "أسلوب المصغّرات مستنتج من العناوين والأرقام فقط، لا من الصور.",
  styleNone: "لا يوجد أسلوب مصغّرات محفوظ لقناتك بعد، فالوصف عام للمجال.",
  fields: { title: "العنوان", idea: "الفكرة", hook: "المقدمة (أول ١٥ ثانية)", scenes: "المشاهد", script: "السكريبت الكامل", thumbnail: "وصف الصورة المصغّرة", status: "الحالة" },
  placeholders: { title: "عنوان الفيديو", idea: "الفكرة في سطرين", hook: "ماذا تقول في أول ١٥ ثانية؟", script: "اكتب السكريبت هنا", thumbnail: "وصف مكتوب لتسلّمه لمصمّم أو تستخدمه في محرّرك" },
  scene: { see: "ما نراه", say: "ما يُقال", seconds: "ثوانٍ", add: "أضف مشهداً", remove: "احذف", up: "أعلى", down: "أسفل", n: (i) => `المشهد ${i}` },
  status: { idea: "فكرة", drafting: "قيد الكتابة", ready: "جاهز", published: "تم النشر" },
  errors: {
    invalid: "بيانات غير صالحة.",
    too_long: "النص أطول من الحد المسموح.",
    not_found: "لم نجد هذه الفكرة.",
    no_profile: "اربط قناتك على يوتيوب أولاً حتى يخطّط الذكاء الاصطناعي لقناتك. الوضع اليدوي متاح دائماً.",
    paused: "ميزات الذكاء الاصطناعي متوقفة مؤقتاً اليوم. الوضع اليدوي ما زال يعمل.",
    limit_minute: "طلبات كثيرة في وقت قصير. انتظر دقيقة ثم حاول مجدداً.",
    limit_day_month: "وصلت إلى حدّ ٣ خطط شهرية بالذكاء الاصطناعي اليوم. جرّب غداً، أو أضف أفكارك يدوياً.",
    limit_day_section: "وصلت إلى حدّ ٣٠ توليداً بالذكاء الاصطناعي اليوم. جرّب غداً، أو أكمل يدوياً.",
    ai_unavailable: "تعذّر الوصول إلى الذكاء الاصطناعي الآن. حاول لاحقاً، أو أكمل يدوياً.",
    empty: "لم نجد أفكاراً مناسبة لقناتك هذه المرة. حاول مجدداً.",
    too_many: "وصلت إلى الحد الأقصى لعدد الأفكار المحفوظة. احذف بعضها أولاً.",
    save_failed: "تعذّر الحفظ. حاول مجدداً.",
    rate_write: "حفظ سريع جداً. انتظر لحظة.",
  },
};

const en: Copy = {
  title: "Content Plan",
  subtitle: "Plan your videos on a calendar and prepare each idea from title to script.",
  generateMonth: "Generate plan with AI",
  generating: "Building your plan…",
  aiNote: "Suggestions are made by AI and stored privately in your account. You are responsible for what you publish.",
  policyLink: "Privacy Policy",
  addIdea: "Add an idea",
  today: "Today",
  prev: "Previous month",
  next: "Next month",
  weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  weekdaysShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  moreItems: (n) => `+${n} more`,
  noProfileTitle: "Link your channel",
  noProfileBody: "Link your YouTube channel from the Media Kit so the AI plans content for YOUR channel. Manual mode works right now.",
  noProfileLink: "Open Media Kit",
  generatedN: (n) => `Added ${n} ideas to your calendar.`,
  back: "Back to calendar",
  dayHeading: "Idea prep room",
  noItemsDay: "No ideas on this day yet.",
  modeAi: "AI",
  modeManual: "Manual",
  fillAll: "Fill everything with AI",
  filling: "Preparing…",
  regenerate: "Regenerate with AI",
  working: "Working…",
  saving: "Saving…",
  saved: "Saved",
  deleteItem: "Delete idea",
  confirmDelete: "Delete this idea for good?",
  sourceAi: "From AI",
  sourceManual: "Manual",
  newsUsed: "News used as context",
  styleTitlesOnly: "Thumbnail style is inferred from titles and stats only, not from the images.",
  styleNone: "No thumbnail style is on file for your channel yet, so the brief is general for the niche.",
  fields: { title: "Title", idea: "Idea", hook: "Hook (first 15 seconds)", scenes: "Scenes", script: "Full script", thumbnail: "Thumbnail brief", status: "Status" },
  placeholders: { title: "Video title", idea: "The idea in 1-2 lines", hook: "What do you say in the first 15 seconds?", script: "Write the script here", thumbnail: "A written brief to hand to a designer or use in your editor" },
  scene: { see: "What we see", say: "What is said", seconds: "Seconds", add: "Add a scene", remove: "Remove", up: "Up", down: "Down", n: (i) => `Scene ${i}` },
  status: { idea: "Idea", drafting: "Drafting", ready: "Ready", published: "Published" },
  errors: {
    invalid: "That input is not valid.",
    too_long: "That text is longer than allowed.",
    not_found: "We could not find that idea.",
    no_profile: "Link your YouTube channel first so the AI can plan for your channel. Manual mode is always available.",
    paused: "AI features are paused for today. Manual mode still works.",
    limit_minute: "Too many requests in a short time. Wait a minute and try again.",
    limit_day_month: "You have used your 3 AI month plans for today. Try tomorrow, or add ideas by hand.",
    limit_day_section: "You have used your 30 AI generations for today. Try tomorrow, or continue by hand.",
    ai_unavailable: "The AI is not reachable right now. Try again later, or continue by hand.",
    empty: "We could not find ideas that fit your channel this time. Try again.",
    too_many: "You have reached the maximum number of saved ideas. Delete some first.",
    save_failed: "Could not save. Try again.",
    rate_write: "Saving too fast. Wait a moment.",
  },
};

export function planCopy(locale: string): Copy {
  return planLang(locale) === "ar" ? ar : en;
}
export type PlanCopy = Copy;
