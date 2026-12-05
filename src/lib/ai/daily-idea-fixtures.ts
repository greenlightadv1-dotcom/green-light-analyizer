import type { ChannelProfile, ModelCall } from "./channel-profile.ts";
import type { ChannelProfileInput } from "../youtube/channel-input.ts";

/**
 * Three invented channels (gaming, cooking, tech) and a SCRIPTED stand-in for
 * the model, shared by the unit tests and scripts/check-daily-idea.mjs.
 *
 * Everything the stand-in "says" is written here by hand. It exercises the
 * pipeline (prompts, checks, retries) and proves nothing about what a real
 * model would suggest; the preview script labels its output accordingly.
 */

export type MockChannel = {
  key: "gaming" | "cooking" | "tech";
  input: ChannelProfileInput;
  profile: ChannelProfile;
  recentTitles: string[];
  topTitles: { title: string; views: number }[];
  /** What the scripted model proposes, in order. The first is deliberately off-niche. */
  candidates: string[];
  /** The scripted fit-check says yes only when the idea contains one of these. */
  keywords: string[];
};

const v = (title: string, viewCount: number, durationSec: number, tags: string[] = []) => ({
  title,
  tags,
  viewCount,
  publishedAt: "2026-12-01T10:00:00Z",
  durationSec,
});

export const MOCK_CHANNELS: MockChannel[] = [
  {
    key: "gaming",
    input: {
      title: "Karim Plays",
      description: "تحديات وختمات ألعاب بالمصري. للتواصل: karim@example.com",
      country: "EG",
      defaultLanguage: "ar",
      recent: [
        v("ختمت إلدن رينج بدون ما أتضرب!! 😱", 182000, 1920, ["elden ring", "gaming"]),
        v("أصعب بوس في اللعبة؟ جربته 50 مرة", 96000, 1100, ["boss"]),
        v("ريأكشن على أغرب باجات فورتنايت", 74000, 780, ["fortnite"]),
      ],
      top: [v("ختمت إلدن رينج بدون ما أتضرب!! 😱", 182000, 1920), v("تحدي الهاردكور في ماينكرافت", 150000, 2400)],
    },
    profile: {
      niche: "gaming",
      sub_niches: ["Elden Ring", "Fortnite", "Minecraft hardcore", "challenge runs"],
      language: "Arabic",
      dialect: "Egyptian Arabic",
      title_style: "Loud, emoji-heavy Egyptian-Arabic titles built on a challenge or shock hook.",
      formats: ["challenge run", "reaction", "boss attempts"],
      typical_length: "12-35 min",
      audience: "Egyptian and Gulf teenagers and young adults who watch gaming challenges.",
    },
    recentTitles: ["ختمت إلدن رينج بدون ما أتضرب!! 😱", "أصعب بوس في اللعبة؟ جربته 50 مرة", "ريأكشن على أغرب باجات فورتنايت"],
    topTitles: [
      { title: "ختمت إلدن رينج بدون ما أتضرب!! 😱", views: 182000 },
      { title: "تحدي الهاردكور في ماينكرافت", views: 150000 },
    ],
    candidates: ["اعمل فطيرة جبنة بالعجينة الهشة واعرض الطريقة خطوة خطوة", "جرّب تختم دارك سولز بسلاح واحد بس وبدون ما تستخدم الدرع، وسجّل كل موت!"],
    keywords: ["ختم", "لعبة", "بوس", "تحدي", "ماينكرافت", "فورتنايت"],
  },
  {
    key: "cooking",
    input: {
      title: "Nora's Kitchen",
      description: "Easy home cooking, weeknight dinners and baking.",
      country: "US",
      defaultLanguage: "en",
      recent: [
        v("15-Minute Garlic Butter Shrimp Pasta", 410000, 540, ["pasta", "quick dinner"]),
        v("I Tried Viral Sheet-Pan Gnocchi", 220000, 660, ["gnocchi"]),
        v("5 Pantry Staples That Save Dinner", 130000, 480, ["pantry"]),
      ],
      top: [v("15-Minute Garlic Butter Shrimp Pasta", 410000, 540), v("I Tried Viral Sheet-Pan Gnocchi", 220000, 660)],
    },
    profile: {
      niche: "home cooking",
      sub_niches: ["weeknight dinners", "pasta", "sheet-pan meals", "pantry cooking"],
      language: "English",
      dialect: null,
      title_style: "Plain Title Case with a time or number hook, no emoji.",
      formats: ["recipe walkthrough", "viral recipe test", "listicle"],
      typical_length: "7-12 min",
      audience: "Busy US home cooks looking for fast, low-effort dinners.",
    },
    recentTitles: ["15-Minute Garlic Butter Shrimp Pasta", "I Tried Viral Sheet-Pan Gnocchi", "5 Pantry Staples That Save Dinner"],
    topTitles: [
      { title: "15-Minute Garlic Butter Shrimp Pasta", views: 410000 },
      { title: "I Tried Viral Sheet-Pan Gnocchi", views: 220000 },
    ],
    candidates: ["Review the newest gaming laptop under $1000 and show real frame rates.", "Test the viral one-pot lemon chicken orzo and rate it for a busy weeknight."],
    keywords: ["recipe", "dinner", "chicken", "pasta", "one-pot", "cook", "orzo"],
  },
  {
    key: "tech",
    input: {
      title: "Omar Tech",
      description: "Phone and gadget reviews in Arabic. Business: omar@example.com",
      country: "SA",
      defaultLanguage: "ar",
      recent: [
        v("مراجعة ايفون 17 برو بعد شهر استخدام", 88000, 840, ["iphone", "review"]),
        v("أفضل 5 هواتف تحت 1500 ريال", 64000, 700, ["phones"]),
        v("هل سماعات الأذن الجديدة تستاهل؟", 41000, 520, ["earbuds"]),
      ],
      top: [v("مراجعة ايفون 17 برو بعد شهر استخدام", 88000, 840)],
    },
    profile: {
      niche: "tech reviews",
      sub_niches: ["smartphones", "earbuds", "budget gadgets"],
      language: "Arabic",
      dialect: "Gulf Arabic",
      title_style: "Direct question or list titles in Gulf-leaning Arabic, product name first.",
      formats: ["long-term review", "top-5 list", "comparison"],
      typical_length: "8-14 min",
      audience: "Saudi and Gulf buyers comparing phones and gadgets by price.",
    },
    recentTitles: ["مراجعة ايفون 17 برو بعد شهر استخدام", "أفضل 5 هواتف تحت 1500 ريال", "هل سماعات الأذن الجديدة تستاهل؟"],
    topTitles: [{ title: "مراجعة ايفون 17 برو بعد شهر استخدام", views: 88000 }],
    candidates: ["جرّب تحدي ماينكرافت هاردكور لمدة 24 ساعة بدون نوم", "قارن بين أفضل 4 ساعات ذكية تحت 800 ريال وأيها تستاهل الشراء"],
    keywords: ["هاتف", "هواتف", "ساعات", "سماعات", "مراجعة", "قارن", "ايفون"],
  },
];

/**
 * A scripted model: answers the idea prompt from the channel's candidate list
 * (in order, repeating the last), and the fit prompt by keyword. Recognises the
 * channel from the prompt text, so it only ever answers from a prompt that
 * actually carries that channel's data.
 */
export function scriptedModel(log: { kind: "profile" | "idea" | "fit"; prompt: string }[] = []): ModelCall {
  const used = new Map<string, number>();
  return (async (request, validate) => {
    const p = request.prompt;
    const channel = MOCK_CHANNELS.find((c) => p.includes(`Niche: ${c.profile.niche}\n`) || p.includes(`Name: ${c.input.title}\n`)) ?? MOCK_CHANNELS[0];
    let answer: unknown;
    if (p.includes("summarising one YouTube channel")) {
      log.push({ kind: "profile", prompt: p });
      answer = channel.profile;
    } else if (p.includes("check whether a suggested video idea belongs")) {
      log.push({ kind: "fit", prompt: p });
      const idea = /<<<IDEA\n([\s\S]*?)\nIDEA/.exec(p)?.[1] ?? "";
      answer = { fits: channel.keywords.some((k) => idea.includes(k)) };
    } else {
      log.push({ kind: "idea", prompt: p });
      const n = used.get(channel.key) ?? 0;
      used.set(channel.key, n + 1);
      answer = { idea: channel.candidates[Math.min(n, channel.candidates.length - 1)] };
    }
    return { value: validate(answer) };
  }) as ModelCall;
}
