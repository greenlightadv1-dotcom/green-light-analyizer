import type { LessonKey } from "./core.ts";

/**
 * The G room's lesson library (CLAUDE.md §50). Written by us, not by a model:
 * the numbers pick the lesson, the creator's own videos fill the example, and
 * the words stay the same every time, so nothing here can be made up.
 * Arabic is Egyptian, the way G talks on the rest of the site.
 */

export type Lesson = {
  title: string;
  /** Why G picked it; {placeholders} come from the lesson's reason numbers. */
  why: string;
  steps: [string, string, string];
  /** The Content Plan item "جربها في الخطة" adds. */
  planTitle: string;
  planIdea: string;
};

type Library = Record<LessonKey, Lesson>;

const AR: Library = {
  hook: {
    title: "أول 5 ثواني",
    why: "الناس كملت {latest_pct}% من آخر فيديو، وفيديوهاتك العادية بيكملوا {typical_pct}%. يعني في ناس بتمشي بدري.",
    steps: [
      "ابدأ بأقوى لحظة في الفيديو أو بالنتيجة، مش بالتعريف بنفسك.",
      "قول في أول جملة الفيديو ده هيدّي المشاهد إيه.",
      "شيل أي سكوت أو مقدمة طويلة قبل أول 5 ثواني.",
    ],
    planTitle: "تجربة: فيديو بيبدأ بأقوى لحظة",
    planIdea: "صوّر الفيديو الجاي وابدأه بأقوى لحظة فيه، وقول في أول جملة المشاهد هياخد إيه. وبعد ما ينزل قارن نسبة المشاهدة بالعادي بتاعك.",
  },
  packaging: {
    title: "العنوان والصورة",
    why: "آخر فيديو جاب {views} مشاهدة في {day_plus} يوم، وأقل رقم عادي ليك في نفس الوقت {low}. واللي دخلوا كملوا زي العادة، فالمشكلة غالباً إن ناس أقل ضغطت.",
    steps: [
      "اكتب 3 عناوين مختلفة للفيديو الجاي واختار أوضحهم.",
      "خلي الصورة فيها حاجة واحدة بس واضحة من بعيد.",
      "قارن العنوان والصورة بأقوى فيديو عندك وشوف الفرق.",
    ],
    planTitle: "تجربة: 3 عناوين وصورة أوضح",
    planIdea: "قبل ما تنزّل الفيديو الجاي اكتب 3 عناوين واختار أوضحهم، واعمل صورة فيها حاجة واحدة واضحة. وبعد ما ينزل قارنه بالعادي بتاعك.",
  },
  consistency: {
    title: "انتظام النزول",
    why: "انت عادة بتنزّل كل {usual_gap} يوم تقريباً، ومن آخر فيديو عدّى {days_since_last} يوم.",
    steps: [
      "اختار يوم ثابت في الأسبوع تنزّل فيه.",
      "جهّز فيديوهين قدام عشان لو اتأخرت.",
      "لو مش هتلحق فيديو كامل، نزّل حاجة أقصر في نفس اليوم.",
    ],
    planTitle: "تجربة: نزول في يوم ثابت",
    planIdea: "حدد يوم ثابت تنزّل فيه الأسبوع ده، وجهّز فيديو احتياطي قصير لو اتأخرت.",
  },
  repeat_winner: {
    title: "كرر اللي نجح",
    why: "أقوى فيديو عندك جاب {ratio} أضعاف العادي بتاعك. الناس عايزة منه تاني.",
    steps: [
      "شوف إيه اللي مختلف في الفيديو ده: الفكرة، العنوان، ولا الطول.",
      "اعمل جزء تاني أو نفس الفكرة بشكل جديد.",
      "قول في الفيديو الجديد إنه كمالة للي نجح.",
    ],
    planTitle: "تجربة: جزء تاني من أقوى فيديو",
    planIdea: "اعمل فيديو بنفس فكرة أقوى فيديو عندك، بشكل جديد، وقول في الأول إنه كمالة له.",
  },
  engagement: {
    title: "خلي الناس تتكلم",
    why: "التفاعل على آخر فيديو {latest}%، وعلى فيديوهاتك العادية {typical}%.",
    steps: [
      "اسأل المشاهدين سؤال واحد واضح في نص الفيديو.",
      "ثبّت تعليق منك فيه نفس السؤال.",
      "رد على أول 10 تعليقات في أول ساعة.",
    ],
    planTitle: "تجربة: سؤال للمشاهدين",
    planIdea: "حط في الفيديو الجاي سؤال واحد واضح للمشاهدين، وثبّت تعليق بيه، ورد على أول التعليقات في أول ساعة.",
  },
  timing: {
    title: "وقت النزول",
    why: "فيديوهاتك اللي نزلت يوم {weekday_name} على الساعة {hour_name} جابت أكتر من غيرها.",
    steps: [
      "نزّل الفيديو الجاي يوم {weekday_name}.",
      "خليه ينزل قبل الساعة {hour_name} بساعة عشان يلحق.",
      "جرّب كده 3 مرات قبل ما تحكم.",
    ],
    planTitle: "تجربة: نزول في أحسن وقت ليك",
    planIdea: "نزّل الفيديو الجاي يوم {weekday_name} على الساعة {hour_name}، وجرّب كده 3 مرات.",
  },
};

const EN: Library = {
  hook: {
    title: "The first 5 seconds",
    why: "Viewers watched {latest_pct}% of your last video, against {typical_pct}% on your usual videos. People are leaving early.",
    steps: [
      "Open with the strongest moment or the result, not an introduction.",
      "Say in the first sentence what the viewer will get.",
      "Cut any silence or long intro before the 5-second mark.",
    ],
    planTitle: "Try: a video that opens with its best moment",
    planIdea: "Open your next video with its strongest moment and say in the first line what viewers will get. After it goes up, compare the percentage viewed with your usual.",
  },
  packaging: {
    title: "Title and thumbnail",
    why: "Your last video had {views} views after {day_plus} days, and your usual range starts at {low} by then. Those who clicked watched as usual, so fewer people clicked.",
    steps: [
      "Write 3 different titles for your next video and pick the clearest.",
      "Keep one clear thing in the thumbnail, readable from far away.",
      "Put the title and thumbnail next to your best video's and compare.",
    ],
    planTitle: "Try: 3 titles and a clearer thumbnail",
    planIdea: "Before you upload your next video, write 3 titles and pick the clearest, and make a thumbnail with one clear thing. Compare it with your usual after it goes up.",
  },
  consistency: {
    title: "Posting steadily",
    why: "You usually post about every {usual_gap} days, and it has been {days_since_last} days since your last video.",
    steps: [
      "Pick one fixed day a week to post.",
      "Keep two videos ready ahead in case you fall behind.",
      "If a full video won't be ready, post something shorter that day.",
    ],
    planTitle: "Try: posting on a fixed day",
    planIdea: "Choose a fixed day to post this week, and prepare a short backup video in case you run late.",
  },
  repeat_winner: {
    title: "Repeat what worked",
    why: "Your best video got {ratio} times your usual views. Viewers want more of it.",
    steps: [
      "Look at what was different: the idea, the title or the length.",
      "Make a part two, or the same idea in a new way.",
      "Say in the new video that it follows the one that worked.",
    ],
    planTitle: "Try: a part two of your best video",
    planIdea: "Make a video on the same idea as your best one, in a new way, and say at the start that it follows it.",
  },
  engagement: {
    title: "Get people talking",
    why: "Engagement on your last video was {latest}%, against {typical}% on your usual videos.",
    steps: [
      "Ask viewers one clear question in the middle of the video.",
      "Pin a comment of yours with the same question.",
      "Reply to the first 10 comments in the first hour.",
    ],
    planTitle: "Try: a question for viewers",
    planIdea: "Put one clear question to viewers in your next video, pin a comment with it, and reply to the first comments in the first hour.",
  },
  timing: {
    title: "When you post",
    why: "Your videos posted on {weekday_name} around {hour_name} did better than the rest.",
    steps: [
      "Post your next video on {weekday_name}.",
      "Have it go up an hour before {hour_name}.",
      "Try it 3 times before you judge.",
    ],
    planTitle: "Try: posting at your best time",
    planIdea: "Post your next video on {weekday_name} around {hour_name}, and try it 3 times.",
  },
};

const WEEKDAYS = {
  ar: ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

export function weekdayName(day: number, ar: boolean): string {
  return (ar ? WEEKDAYS.ar : WEEKDAYS.en)[((day % 7) + 7) % 7];
}

export function hourName(hour: number, ar: boolean): string {
  const h = ((hour % 24) + 24) % 24;
  const twelve = h % 12 === 0 ? 12 : h % 12;
  if (ar) return `${twelve} ${h < 12 ? "الصبح" : h < 17 ? "الضهر" : "بالليل"}`;
  return `${twelve} ${h < 12 ? "AM" : "PM"}`;
}

export function formatCount(n: number, ar: boolean): string {
  const abs = Math.abs(n);
  const fmt = (v: number) => (Math.round(v * 10) / 10).toString();
  if (abs >= 1_000_000) return `${fmt(n / 1_000_000)}${ar ? " مليون" : "M"}`;
  if (abs >= 1_000) return `${fmt(n / 1_000)}${ar ? " ألف" : "K"}`;
  return String(Math.round(n));
}

/** Fills {placeholders} from the lesson's numbers; an unknown placeholder stays out of sight as "…". */
export function fill(text: string, reason: Record<string, number>, ar: boolean): string {
  return text.replace(/\{(\w+)\}/g, (_m, key: string) => {
    if (key === "weekday_name") return typeof reason.weekday === "number" ? weekdayName(reason.weekday, ar) : "…";
    if (key === "hour_name") return typeof reason.hour === "number" ? hourName(reason.hour, ar) : "…";
    if (key === "day_plus") return typeof reason.day === "number" ? String(reason.day + 1) : "…";
    const v = reason[key];
    if (typeof v !== "number") return "…";
    if (key === "views" || key === "low") return formatCount(v, ar);
    return String(Math.round(v * 10) / 10);
  });
}

export function lessonText(key: LessonKey, reason: Record<string, number>, ar: boolean) {
  const l = (ar ? AR : EN)[key];
  return {
    title: l.title,
    why: fill(l.why, reason, ar),
    steps: l.steps.map((s) => fill(s, reason, ar)) as [string, string, string],
    planTitle: fill(l.planTitle, reason, ar),
    planIdea: fill(l.planIdea, reason, ar),
  };
}
