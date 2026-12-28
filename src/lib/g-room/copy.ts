import type { Fact, Outcome, Wake } from "./core.ts";
import { formatCount, hourName, weekdayName } from "./lessons.ts";

/**
 * Words on the G room page (CLAUDE.md §54), Egyptian Arabic first and
 * English for every other language. Every sentence is built from numbers the
 * platforms returned; nothing here is written by a model.
 */

const NAMES: Record<string, string> = { youtube: "YouTube", tiktok: "TikTok", twitch: "Twitch", kick: "Kick", instagram: "Instagram", facebook: "Facebook" };
export const platformName = (p: string) => NAMES[p] ?? p;

export type RoomLang = "ar" | "en";
export const roomLang = (locale: string): RoomLang => (locale === "ar" ? "ar" : "en");

const AR = {
  title: "غرفة G",
  description: "G بيقرا أرقامك من كل منصة ربطتها، ويقولك آخر فيديو ماشي إزاي ويديك درس واحد كل أسبوع.",
  wake(w: Wake): string {
    switch (w.kind) {
      case "connect":
        return "اربط قناتك عشان أقدر أقرا أرقامك وأقولك تتحسن إزاي.";
      case "below":
        return `آخر فيديو على ${platformName(w.platform)} ماشي أقل من العادي بتاعك بحوالي ${w.gapPct}%. تعالى نشوف ليه.`;
      case "above":
        return `آخر فيديو على ${platformName(w.platform)} ماشي أحسن من العادي بتاعك بحوالي ${w.gapPct}%. تعالى نشوف إيه اللي نجح.`;
      case "within":
        return `آخر فيديو على ${platformName(w.platform)} ماشي في العادي بتاعك. تعالى نشوف إزاي نطلّعه فوق.`;
      case "quiet":
        return `عدّى ${w.days} يوم من آخر فيديو على ${platformName(w.platform)}. خلينا نرجع للنزول.`;
      case "building":
        return `بجمع أرقام فيديوهاتك على ${platformName(w.platform)}. الشارت هيكمل لما يبقى عندي فيديوهات كفاية للمقارنة.`;
    }
  },
  wakeCta: "شوف الدرس",
  connect: "اربط",
  connected: "متربطة",
  platformsTitle: "منصاتك",
  chartTitle: "آخر فيديو قدام العادي بتاعك",
  views: "المشاهدات",
  usual: "الأداء المعتاد",
  thisVideo: "الفيديو ده",
  day: (d: number) => `يوم ${d}`,
  afterDays: (d: number) => `بعد ${d} ${d === 1 ? "يوم" : "أيام"}`,
  vsUsual: (diff: string, up: boolean) => `${up ? "أعلى" : "أقل"} من نص العادي بـ ${diff}`,
  usualRange: (low: string, high: string) => `العادي بتاعك في نفس الوقت: من ${low} لـ ${high}`,
  basedOn: (n: number) => `محسوب من آخر ${n} فيديوهات من نفس النوع`,
  kind: { short: "Shorts", long: "فيديو طويل", live: "بث مباشر", other: "فيديو" } as Record<string, string>,
  chartNote: {
    connect: "اربط يوتيوب أو تيك توك أو تويتش عشان الشارت يظهر.",
    few_videos: "محتاج على الأقل 4 فيديوهات قبل آخر فيديو من نفس النوع عشان أرسم العادي بتاعك.",
    collecting: "بسجّل مشاهدات فيديوهاتك كل يوم. الشارت هيكمل بعد حوالي أسبوعين.",
    not_ready: "الغرفة لسه بتتجهز، والشارت هيظهر قريب.",
  } as Record<string, string>,
  explainTitle: "G بيشرح الفرق",
  fact(f: Fact): string {
    switch (f.kind) {
      case "views":
        return f.status === "within"
          ? `الفيديو جاب ${formatCount(f.views, true)} في ${f.day + 1} يوم، وده جوه العادي بتاعك (من ${formatCount(f.low, true)} لـ ${formatCount(f.high, true)}).`
          : `الفيديو جاب ${formatCount(f.views, true)} في ${f.day + 1} يوم، والعادي بتاعك في نفس الوقت من ${formatCount(f.low, true)} لـ ${formatCount(f.high, true)}.`;
      case "retention":
        return `الناس كملت ${f.latest}% من الفيديو، وفيديوهاتك العادية بيكملوا ${f.typical}%.`;
      case "timing":
        return `نزل يوم ${weekdayName(f.latest.weekday, true)} الساعة ${hourName(f.latest.hour, true)}، وأحسن وقت ليك يوم ${weekdayName(f.best.weekday, true)} حوالي ${hourName(f.best.hour, true)}.`;
      case "spacing":
        return `نزل بعد ${f.gapDays} يوم من اللي قبله، وانت عادة بتنزّل كل ${f.usualDays} يوم.`;
    }
  },
  noFacts: "مفيش فرق واضح أقدر أشرحه بالأرقام دلوقتي.",
  numbersTitle: "أرقامك",
  followers: "المتابعين",
  growth: (delta: string, days: number, up: boolean) => `${up ? "+" : "−"}${delta} في آخر ${days} يوم`,
  noGrowth: "النمو هيظهر بعد شهر من الربط",
  medianViews: "متوسط المشاهدات",
  bestTime: "أحسن وقت تنزّل فيه",
  bestTimeValue: (wd: number, h: number) => `${weekdayName(wd, true)} حوالي ${hourName(h, true)}`,
  noBestTime: "محتاج فيديوهات أكتر",
  cairoTime: "بتوقيت القاهرة",
  notConnected: "مش متربطة",
  standoutsTitle: "أقوى وأضعف فيديو",
  best: "الأقوى",
  worst: "الأضعف",
  ratio: (r: number) => `${r} × العادي بتاعك`,
  pct: (p: number) => `الناس كملت ${p}% منه`,
  standoutLine: (bestPct: number | null, worstPct: number | null) =>
    bestPct !== null && worstPct !== null
      ? `الناس كملت ${bestPct}% من الأقوى و${worstPct}% من الأضعف. ابدأ الفيديو الجاي زي الأقوى.`
      : "قارن العنوان والصورة وأول ثواني في الاتنين، الفرق غالباً هناك.",
  lessonTitle: "درس الأسبوع",
  lessonWhy: "ليه الدرس ده",
  steps: "اعمل كده",
  example: "مثال من فيديوهاتك",
  exampleLine: (title: string, views: string) => `"${title}" — ${views} مشاهدة`,
  tryIt: "جربها في الخطة",
  trying: "بضيفها...",
  tried: "اتضافت لخطتك",
  added: (date: string) => `اتضافت لخطتك يوم ${date}.`,
  noLesson: "الدرس الأول هيظهر لما يبقى عندي أرقام كفاية.",
  errors: { not_found: "الدرس ده مش موجود.", already: "الدرس ده اتضاف قبل كده.", too_many: "خطتك مليانة في الشهر الجاي.", save_failed: "ماقدرتش أضيفه دلوقتي، جرّب تاني.", limited: "جربت كتير، استنى شوية وجرّب تاني." } as Record<string, string>,
  newsTitle: "فكرة من خبر النهارده",
  newsBody: "G بيكتبلك كل يوم فيديو من خبر في مجالك، تقدر تضيفه لخطتك أو تشيله.",
  newsCta: "افتح خطة المحتوى",
  historyTitle: "اتحسنت ولا لأ",
  outcome(o: Outcome): string {
    if (o.status === "early") return o.sample === 0 ? "لسه مفيش فيديو نزل بعد الدرس." : "لسه بدري، محتاج فيديوهين على الأقل بعد الدرس.";
    const b = formatCount(o.before ?? 0, true);
    const a = formatCount(o.after ?? 0, true);
    if (o.status === "better") return `اتحسنت: متوسطك بقى ${a} بعد ما كان ${b}.`;
    if (o.status === "worse") return `لسه: متوسطك ${a} وكان ${b}. جرّب الدرس تاني.`;
    return `زي ما هو تقريباً: ${a} وكان ${b}.`;
  },
  noHistory: "الدروس اللي فاتت هتظهر هنا مع أرقامك بعدها.",
  source: "الأرقام من المنصات اللي ربطتها بس، مفيش رقم متخمّن.",
};

type Copy = typeof AR;

const EN: Copy = {
  title: "G room",
  description: "G reads your numbers from every platform you connected, tells you how your last video is doing, and gives you one lesson a week.",
  wake(w: Wake): string {
    switch (w.kind) {
      case "connect":
        return "Connect your channel so I can read your numbers and show you how to grow.";
      case "below":
        return `Your last ${platformName(w.platform)} video is about ${w.gapPct}% below your usual. Let's see why.`;
      case "above":
        return `Your last ${platformName(w.platform)} video is about ${w.gapPct}% above your usual. Let's see what worked.`;
      case "within":
        return `Your last ${platformName(w.platform)} video is within your usual range. Let's see how to push it higher.`;
      case "quiet":
        return `It has been ${w.days} days since your last ${platformName(w.platform)} video. Let's get back to posting.`;
      case "building":
        return `I'm collecting your ${platformName(w.platform)} numbers. The chart fills in once there are enough videos to compare.`;
    }
  },
  wakeCta: "See the lesson",
  connect: "Connect",
  connected: "Connected",
  platformsTitle: "Your platforms",
  chartTitle: "Your last video against your usual",
  views: "Views",
  usual: "Typical performance",
  thisVideo: "This video",
  day: (d: number) => `Day ${d}`,
  afterDays: (d: number) => `after ${d} ${d === 1 ? "day" : "days"}`,
  vsUsual: (diff: string, up: boolean) => `${diff} ${up ? "above" : "below"} your usual middle`,
  usualRange: (low: string, high: string) => `Your usual by this point: ${low} to ${high}`,
  basedOn: (n: number) => `From your last ${n} videos of the same kind`,
  kind: { short: "Shorts", long: "Long video", live: "Live stream", other: "Video" },
  chartNote: {
    connect: "Connect YouTube, TikTok or Twitch to see the chart.",
    few_videos: "I need at least 4 earlier videos of the same kind to draw your usual range.",
    collecting: "I'm recording your videos' views every day. The chart fills in in about two weeks.",
    not_ready: "The room is still being set up; the chart shows up soon.",
  },
  explainTitle: "G explains the gap",
  fact(f: Fact): string {
    switch (f.kind) {
      case "views":
        return f.status === "within"
          ? `This video had ${formatCount(f.views, false)} views after ${f.day + 1} days, within your usual (${formatCount(f.low, false)} to ${formatCount(f.high, false)}).`
          : `This video had ${formatCount(f.views, false)} views after ${f.day + 1} days; your usual by then is ${formatCount(f.low, false)} to ${formatCount(f.high, false)}.`;
      case "retention":
        return `Viewers watched ${f.latest}% of it; your usual videos keep ${f.typical}%.`;
      case "timing":
        return `It went up on ${weekdayName(f.latest.weekday, false)} at ${hourName(f.latest.hour, false)}; your best time is ${weekdayName(f.best.weekday, false)} around ${hourName(f.best.hour, false)}.`;
      case "spacing":
        return `It came ${f.gapDays} days after the one before; you usually post every ${f.usualDays} days.`;
    }
  },
  noFacts: "No clear gap I can explain with numbers right now.",
  numbersTitle: "Your numbers",
  followers: "Followers",
  growth: (delta: string, days: number, up: boolean) => `${up ? "+" : "−"}${delta} in the last ${days} days`,
  noGrowth: "Growth shows a month after connecting",
  medianViews: "Typical views",
  bestTime: "Best time to post",
  bestTimeValue: (wd: number, h: number) => `${weekdayName(wd, false)} around ${hourName(h, false)}`,
  noBestTime: "Needs more videos",
  cairoTime: "Cairo time",
  notConnected: "Not connected",
  standoutsTitle: "Best and weakest video",
  best: "Best",
  worst: "Weakest",
  ratio: (r: number) => `${r}× your usual`,
  pct: (p: number) => `viewers watched ${p}%`,
  standoutLine: (bestPct: number | null, worstPct: number | null) =>
    bestPct !== null && worstPct !== null
      ? `Viewers watched ${bestPct}% of the best and ${worstPct}% of the weakest. Open your next video like the best one.`
      : "Compare the title, thumbnail and first seconds of the two; the difference is usually there.",
  lessonTitle: "Lesson of the week",
  lessonWhy: "Why this lesson",
  steps: "Do this",
  example: "An example from your videos",
  exampleLine: (title: string, views: string) => `"${title}" — ${views} views`,
  tryIt: "Try it in my plan",
  trying: "Adding...",
  tried: "Added to your plan",
  added: (date: string) => `Added to your plan on ${date}.`,
  noLesson: "Your first lesson shows up once there are enough numbers.",
  errors: { not_found: "This lesson no longer exists.", already: "This lesson is already in your plan.", too_many: "Your plan is full for the next month.", save_failed: "I couldn't add it just now. Try again.", limited: "Too many tries. Wait a little and try again." },
  newsTitle: "An idea from today's news",
  newsBody: "Every day G writes you a video from a headline in your niche, which you can add to your plan or dismiss.",
  newsCta: "Open the Content Plan",
  historyTitle: "Did it help?",
  outcome(o: Outcome): string {
    if (o.status === "early") return o.sample === 0 ? "No video has gone up since this lesson yet." : "Too early: it needs at least two videos after the lesson.";
    const b = formatCount(o.before ?? 0, false);
    const a = formatCount(o.after ?? 0, false);
    if (o.status === "better") return `Better: your typical views went from ${b} to ${a}.`;
    if (o.status === "worse") return `Not yet: ${a}, down from ${b}. Try the lesson again.`;
    return `About the same: ${a}, was ${b}.`;
  },
  noHistory: "Past lessons show up here with your numbers after them.",
  source: "Numbers come only from the platforms you connected; nothing is guessed.",
};

export const ROOM_COPY: Record<RoomLang, Copy> = { ar: AR, en: EN };
