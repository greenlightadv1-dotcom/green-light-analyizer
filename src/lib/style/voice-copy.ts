/**
 * Text for Settings → Your voice in videos (CLAUDE.md §52), Arabic first and
 * English (French, Spanish and German interfaces show the English). Pure data.
 */

export type VoiceLang = "ar" | "en";
export const voiceLang = (locale: string): VoiceLang => (locale === "ar" ? "ar" : "en");

type Copy = {
  title: string;
  intro: string;
  consent: string;
  pick: string;
  pickHint: (min: number, max: number) => string;
  reading: string;
  sending: string;
  done: string;
  samples: (n: number, max: number) => string;
  remove: string;
  learn: string;
  learning: string;
  needMore: (n: number) => string;
  learnt: string;
  edit: string;
  save: string;
  cancel: string;
  saved: string;
  deleteAll: string;
  confirmDelete: string;
  deleted: string;
  examples: string;
  notReady: string;
  fields: Record<"hook_type" | "opening_lines" | "dialect" | "slang" | "pacing" | "humor" | "segments" | "ending" | "cta", string>;
  listHint: string;
  errors: Record<"too_big" | "unreadable" | "silent" | "no_consent" | "rate_limited" | "paused" | "unconfigured" | "too_many" | "failed" | "too_few" | "ai_unavailable" | "limited" | "not_ready", string>;
};

const ar: Copy = {
  title: "صوتك في الفيديوهات",
  intro: "ارفع من 3 لـ5 من أحسن فيديوهاتك. G بيسمع أول دقيقة ونص من كل واحد ويتعلم إزاي بتفتح الفيديو وبتتكلم، عشان يكتبلك المقدمات والسكريبتات بصوتك إنت.",
  consent: "موافق إن Green Light يفرّغ كلام أول دقيقة ونص من الفيديوهات اللي هختارها عشان يتعلم أسلوبي. الصوت بيتبعت لـ Groq عشان التفريغ وبيتمسح فورًا، والكلام المكتوب بيتحفظ وأقدر أشوفه وأمسحه في أي وقت. الفيديو نفسه مش بيترفع.",
  pick: "اختار فيديوهات",
  pickHint: (min, max) => `من ${min} لـ${max} فيديوهات. الفيديو مش بيترفع، بناخد الصوت بس من جهازك.`,
  reading: "بناخد الصوت…",
  sending: "بنفرّغ الكلام…",
  done: "اتفرّغ",
  samples: (n, max) => `${n} من ${max}`,
  remove: "امسح",
  learn: "اتعلم أسلوبي",
  learning: "G بيتعلم أسلوبك…",
  needMore: (n) => `ارفع ${n} كمان عشان G يقدر يتعلم.`,
  learnt: "ده اللي G اتعلمه من فيديوهاتك. تقدر تعدّله.",
  edit: "عدّل",
  save: "احفظ",
  cancel: "إلغاء",
  saved: "اتحفظ.",
  deleteAll: "امسح صوتي والفيديوهات المفرّغة",
  confirmDelete: "متأكد؟ هيتمسح كل اللي G اتعلمه والكلام المفرّغ.",
  deleted: "اتمسح.",
  examples: "مقدمات حقيقية من فيديوهاتك (بيستخدمها G كأمثلة)",
  notReady: "الميزة دي لسه بتتجهز.",
  fields: {
    hook_type: "إزاي بتشد الناس في أول ثواني",
    opening_lines: "جمل بتفتح بيها",
    dialect: "اللهجة",
    slang: "كلمات بتكررها",
    pacing: "سرعتك",
    humor: "نوع الهزار",
    segments: "فقرات بتتكرر",
    ending: "بتقفل إزاي",
    cta: "بتطلب لايك واشتراك إزاي",
  },
  listHint: "كل واحدة في سطر",
  errors: {
    too_big: "الملف كبير أوي. اختار فيديو أصغر من 400 ميجا.",
    unreadable: "المتصفح مش قادر يقرا صوت الملف ده. جرّب ملف تاني أو من الكمبيوتر.",
    silent: "مفيش كلام كفاية في أول الفيديو ده.",
    no_consent: "علّم على مربع الموافقة الأول.",
    rate_limited: "كفاية كده دلوقتي. جرّب تاني بعد ساعة.",
    paused: "التفريغ واقف النهارده. جرّب بكرة.",
    unconfigured: "التفريغ لسه متفعلش على الموقع.",
    too_many: "عندك 5 خلاص. امسح واحد الأول.",
    failed: "ماقدرناش نفرّغه. جرّب تاني.",
    too_few: "محتاج 3 فيديوهات على الأقل.",
    ai_unavailable: "G مش قادر يتعلم دلوقتي. جرّب تاني بعد شوية.",
    limited: "استنى شوية وجرّب تاني.",
    not_ready: "الميزة دي لسه بتتجهز.",
  },
};

const en: Copy = {
  title: "Your voice in videos",
  intro: "Upload 3 to 5 of your best videos. G listens to the first minute and a half of each and learns how you open and how you talk, so it writes your openings and scripts in your own voice.",
  consent: "I agree that Green Light transcribes the first minute and a half of the videos I choose to learn my style. The sound is sent to Groq for transcription and deleted right away; the text is kept and I can see and delete it at any time. The video itself is not uploaded.",
  pick: "Choose videos",
  pickHint: (min, max) => `${min} to ${max} videos. The video isn't uploaded; only the sound is taken, on your device.`,
  reading: "Taking the sound…",
  sending: "Transcribing…",
  done: "Transcribed",
  samples: (n, max) => `${n} of ${max}`,
  remove: "Remove",
  learn: "Learn my style",
  learning: "G is learning your style…",
  needMore: (n) => `Upload ${n} more so G can learn.`,
  learnt: "This is what G learnt from your videos. You can edit it.",
  edit: "Edit",
  save: "Save",
  cancel: "Cancel",
  saved: "Saved.",
  deleteAll: "Delete my voice and transcripts",
  confirmDelete: "Are you sure? Everything G learnt and every transcript will be deleted.",
  deleted: "Deleted.",
  examples: "Real openings from your videos (G uses them as examples)",
  notReady: "This feature isn't switched on yet.",
  fields: {
    hook_type: "How you grab people in the first seconds",
    opening_lines: "Lines you open with",
    dialect: "Dialect",
    slang: "Words you keep using",
    pacing: "Your pace",
    humor: "Kind of humour",
    segments: "Recurring segments",
    ending: "How you end",
    cta: "How you ask for likes and subscriptions",
  },
  listHint: "One per line",
  errors: {
    too_big: "That file is too big. Choose a video under 400 MB.",
    unreadable: "Your browser can't read the sound in this file. Try another file, or a computer.",
    silent: "There isn't enough talking at the start of this video.",
    no_consent: "Tick the consent box first.",
    rate_limited: "That's enough for now. Try again in an hour.",
    paused: "Transcription is paused for today. Try tomorrow.",
    unconfigured: "Transcription isn't switched on on the site yet.",
    too_many: "You already have 5. Remove one first.",
    failed: "We couldn't transcribe it. Try again.",
    too_few: "You need at least 3 videos.",
    ai_unavailable: "G can't learn right now. Try again in a little while.",
    limited: "Wait a moment and try again.",
    not_ready: "This feature isn't switched on yet.",
  },
};

export const VOICE_COPY: Record<VoiceLang, Copy> = { ar, en };
