/**
 * Text for the public media kit at /p/<slug> (CLAUDE.md §55). Arabic and
 * English; other interface languages show the English. Pure data.
 */

export type KitLang = "ar" | "en";
export const kitLang = (locale: string): KitLang => (locale === "ar" ? "ar" : "en");

export type KitCopy = {
  share: string;
  copied: string;
  mediaKit: string;
  verified: string;
  totalFollowers: string;
  typicalViews: string;
  platforms: string;
  platformsTitle: string;
  followers: string;
  growth: (pct: string) => string;
  gained: (n: string) => string;
  longViews: string;
  shortsViews: string;
  range: (low: string, high: string) => string;
  liveViewers: string;
  engagement: string;
  posts: string;
  declared: string;
  declaredViews: string;
  updated: (date: string) => string;
  fromAccount: string;
  audienceTitle: string;
  audienceNote: string;
  videosTitle: string;
  topTab: string;
  recentTab: string;
  views: (n: string) => string;
  watchOn: string;
  contentTitle: string;
  niche: string;
  formats: string;
  language: string;
  audienceLine: string;
  rateTitle: string;
  rateNote: string;
  workTitle: string;
  socialTitle: string;
  cta: string;
  ctaNote: string;
  footer: (name: string) => string;
  print: string;
  noData: string;
};

const ar: KitCopy = {
  share: "شارك",
  copied: "اتنسخ اللينك",
  mediaKit: "الملف الإعلامي",
  verified: "موثّق من Green Light",
  totalFollowers: "إجمالي المتابعين",
  typicalViews: "المشاهدات المعتادة",
  platforms: "منصات",
  platformsTitle: "الأرقام على كل منصة",
  followers: "متابع",
  growth: (pct) => `${pct} في آخر 30 يوم`,
  gained: (n) => `${n} متابع جديد في آخر 30 يوم`,
  longViews: "مشاهدات الفيديو الطويل",
  shortsViews: "مشاهدات الشورتس",
  range: (low, high) => `عادةً بين ${low} و${high}`,
  liveViewers: "مشاهدين البث في المتوسط",
  engagement: "نسبة التفاعل",
  posts: "فيديو منشور",
  declared: "حسب صانع المحتوى",
  declaredViews: "متوسط المشاهدات (حسب صانع المحتوى)",
  updated: (date) => `من الحساب المربوط · ${date}`,
  fromAccount: "من الحساب المربوط",
  audienceTitle: "الجمهور منين",
  audienceNote: "من إحصائيات يوتيوب الرسمية للقناة.",
  videosTitle: "فيديوهات من القناة",
  topTab: "الأكتر مشاهدة",
  recentTab: "الأحدث",
  views: (n) => `${n} مشاهدة`,
  watchOn: "اتفرج على يوتيوب",
  contentTitle: "نوع المحتوى",
  niche: "المجال",
  formats: "شكل المحتوى",
  language: "اللغة",
  audienceLine: "الجمهور",
  rateTitle: "السعر المبدئي",
  rateNote: "السعر النهائي بيتحدد حسب نوع الإعلان، ويتم الاتفاق عليه جوه Green Light.",
  workTitle: "شغل سابق",
  socialTitle: "الحسابات",
  cta: "اشتغل معايا عن طريق Green Light",
  ctaNote: "ابعت عرضك واتفق وادفع بأمان جوه Green Light.",
  footer: (name) => `الملف الإعلامي لـ ${name}، معمول على Green Light.`,
  print: "اطبع أو احفظ PDF",
  noData: "الأرقام هتظهر هنا أول ما صانع المحتوى يربط حساباته.",
};

const en: KitCopy = {
  share: "Share",
  copied: "Link copied",
  mediaKit: "Media kit",
  verified: "Verified by Green Light",
  totalFollowers: "Total followers",
  typicalViews: "Typical views",
  platforms: "Platforms",
  platformsTitle: "Numbers by platform",
  followers: "followers",
  growth: (pct) => `${pct} in the last 30 days`,
  gained: (n) => `${n} new followers in the last 30 days`,
  longViews: "Views per long video",
  shortsViews: "Views per Short",
  range: (low, high) => `usually ${low} to ${high}`,
  liveViewers: "Average live viewers",
  engagement: "Engagement rate",
  posts: "videos posted",
  declared: "As stated by the creator",
  declaredViews: "Average views (as stated by the creator)",
  updated: (date) => `From the connected account · ${date}`,
  fromAccount: "From the connected account",
  audienceTitle: "Where the audience is",
  audienceNote: "From the channel's official YouTube analytics.",
  videosTitle: "Videos from the channel",
  topTab: "Most watched",
  recentTab: "Latest",
  views: (n) => `${n} views`,
  watchOn: "Watch on YouTube",
  contentTitle: "Content",
  niche: "Niche",
  formats: "Formats",
  language: "Language",
  audienceLine: "Audience",
  rateTitle: "Starting price",
  rateNote: "The final price depends on the type of ad and is agreed inside Green Light.",
  workTitle: "Past work",
  socialTitle: "Accounts",
  cta: "Work with me through Green Light",
  ctaNote: "Send your offer, agree and pay safely inside Green Light.",
  footer: (name) => `${name}'s media kit, made on Green Light.`,
  print: "Print or save as PDF",
  noData: "Numbers show here once the creator connects their accounts.",
};

export const KIT_COPY: Record<KitLang, KitCopy> = { ar, en };
