/**
 * "Someone selling to the creator" is the most common non-offer that reached
 * the deal list: a video editor, a thumbnail designer or a growth service
 * writes to the creator, says "collaboration", mentions the channel, and the
 * screener scores it like a sponsor. Money flows the other way, so it is not
 * a deal.
 *
 * Pure and free, so it runs before the paid classifier for a new sender. It is
 * deliberately one-sided: it holds a mail only when it reads as a service pitch
 * AND carries no sign that anyone would pay the creator. Anything that mentions
 * a sponsorship, a commission, a budget or a fee for the creator goes on to the
 * classifier as before. A held mail is never deleted: it is listed in the
 * inbox's held panel, and the Manual Analyzer still opens a room for it.
 *
 * Patterns cover Egyptian and Modern Standard Arabic as well as English,
 * because most of the creators' mail is in Arabic.
 */

const SELLER_PATTERNS: [RegExp, string][] = [
  [/مونتير|مونتاج|مونتج|\bvideo editor\b|\bediting services?\b|\bi (?:can|will|could) edit\b|\bi(?:'|’)?m an? (?:freelance )?(?:video )?editor\b/i, "offers video editing"],
  [/ثا?م[بن]?ي?نيل|ثمبنيل|صور[ةه] مصغر[ةه]|\bthumbnails? (?:design|designer|artist)\b|\bi (?:design|make|create) thumbnails\b/i, "offers thumbnail design"],
  [/(?:بصمم|بعمل تصاميم|مصمم جرافيك|تصميم (?:لوجو|شعار|بانر|بوسترات))|\bgraphic designer\b|\blogo design\b/i, "offers design work"],
  [/نماذج? من شغلي|عين[ةه] من شغلي|عينات من شغلي|سابق[ةه] أعمال|بورتفوليو|\bmy portfolio\b|\bsamples? of my work\b|\bmy (?:previous|past) work\b/i, "shows a portfolio of their own work"],
  [/تجرب[ةه] مجاني[ةه]|\bfree (?:trial|test edit|sample edit|sample)\b/i, "offers a free trial of their service"],
  [/\bgrow your (?:channel|audience|subscribers)\b|\bincrease your (?:views|subscribers|followers)\b|\bseo services?\b|\bchannel management services?\b|\bwe (?:can |will |could )?manage your channel\b|زيادة (?:المشاهدات|المشتركين|المتابعين)|إدارة القناة|ادارة القناة/i, "offers channel growth or management"],
  [/ديزاينر|ديزاين|موشن(?: جرافيك)?|فويس ?أوفر|فويس ?اوفر|تعليق صوتي|كاتب (?:محتوى|سكريبت)|بكتب سكريبت|ممنتج|منتج فيديو|أقدر أحسّن|اقدر احسن|أقدر أحسن|بعمل (?:مونتاج|تصاميم|ثامنيل|فيديوهات|ريلز|شورتس) |\bmotion graphics?\b|\bvoice ?over\b|\bscript ?writ\w*\b|\bvideo producer\b|\bsocial media manager\b|\bi can (?:improve|redesign|help you grow)\b/i, "offers creative or production services"],
  [/\blist (?:your|the) channel\b|\bsell your channel\b|\bbuy your channel\b|بيع القناة|شراء قناتك|شراء القناة/i, "offers to buy or list the channel"],
];

const PAYS_CREATOR_PATTERNS: RegExp[] = [
  /رعاي[ةه]|سبونسر|إعلان مدفوع|اعلان مدفوع|إعلان عن|اعلان عن|ندفع|هندفع|مقابل مادي|ميزاني[ةه]|عمول[ةه]|نسب[ةه] من (?:المبيعات|الأرباح|كل)|أفلييت|افلييت|شراك[ةه] مدفوع[ةه]|منتج مجاني|ترويج (?:ل|لـ)?(?:تطبيق|منتج|لعب|متجر|موقع)نا/i,
  /\bsponsor(?:ship|ed|ing)?\b|\bpaid (?:promotion|partnership|collab\w*|post|review)\b|\bwe(?:'|’)?ll pay\b|\bwe will pay\b|\bpay you\b|\bcompensat\w+\b|\bbudget\b|\bcommission\b|\baffiliate\b|\brevenue share\b|\bpromote our\b|\bfeature our\b|\bfree product\b|\bbrand deal\b|\bfee\b/i,
  // A stated amount for the creator per month or per piece is a payout, whatever the rest says.
  /\$\s?\d[\d,]*(?:\.\d+)?\s*(?:usd\s*)?(?:per|\/|a|each)\s*(?:month|video|post|stream|story)\b/i,
];

export type ServicePitch = { pitch: boolean; reasons: string[] };

export function detectServicePitch(input: { subject: string; bodyText: string }): ServicePitch {
  const text = `${input.subject ?? ""}\n${input.bodyText ?? ""}`.slice(0, 20_000);
  const reasons = SELLER_PATTERNS.filter(([re]) => re.test(text)).map(([, why]) => why);
  if (!reasons.length) return { pitch: false, reasons: [] };
  if (PAYS_CREATOR_PATTERNS.some((re) => re.test(text))) return { pitch: false, reasons: [] };
  return { pitch: true, reasons };
}

/**
 * Another creator or a clip channel asking permission to re-upload, clip or
 * react to the creator's videos or streams. Usually polite, often says "تعاون",
 * and never a sponsorship: no one pays the creator for a brand. Held the same
 * way as a service pitch, unless the mail says the creator would be paid.
 */
const CONTENT_REQUEST_PATTERNS: RegExp[] = [
  /(?:أنزل|انزل|أرفع|ارفع|انشر|أنشر) (?:مقاطع|لقطات|كليبات|فيديوهات) (?:من|ل) (?:بثوث|بث|فيديوهات|قنات)|ريأكشن|رياكشن|ريأكت|إعادة رفع|اعادة رفع|تسمحلي|تسمح لي|هل تسمح|موافق اني/i,
  /\bre-?upload\b|\bclips? (?:from|of) your (?:streams?|videos?|content)\b|\breact(?:ion)? (?:videos? )?(?:to|on) your\b|\bpermission to (?:use|upload|post|clip)\b/i,
];

export function detectContentRequest(input: { subject: string; bodyText: string }): ServicePitch {
  const text = `${input.subject ?? ""}\n${input.bodyText ?? ""}`.slice(0, 20_000);
  if (!CONTENT_REQUEST_PATTERNS.some((re) => re.test(text))) return { pitch: false, reasons: [] };
  if (PAYS_CREATOR_PATTERNS.some((re) => re.test(text))) return { pitch: false, reasons: [] };
  return { pitch: true, reasons: ["asks permission to re-upload, clip or react to the creator's content"] };
}

/**
 * Words that a real sponsorship or brand offer uses somewhere: a sponsor, an ad,
 * a promotion, a campaign, a paid collaboration, a commission, a budget. A mail
 * the classifier calls an offer but that has none of these and states neither a
 * payment nor a deliverable is held rather than opened as a deal.
 */
const OFFER_SIGNAL =
  /رعاي[ةه]|سبونسر|إعلان|اعلان|إعلاني|دعاي[ةه]|ترويج|برومو|حمل[ةه] (?:إعلاني[ةه]|تسويقي[ةه])|مدفوع|عمول[ةه]|ميزاني[ةه]|أفلييت|افلييت|شراك[ةه]|براند|علام[ةه] تجاري[ةه]|\bsponsor\w*|\bpaid\b|\bpromot\w+|\bcampaign\b|\bpartnership\b|\bbrand\b|\bcommission\b|\baffiliate\b|\bbudget\b|\bad(?:vert\w*)?\b|\bcollab\w*\b|\binfluencer\b|\bgame key\b|\bfree product\b/i;

export function hasOfferSignal(input: { subject: string; bodyText: string }): boolean {
  return OFFER_SIGNAL.test(`${input.subject ?? ""}\n${input.bodyText ?? ""}`.slice(0, 20_000));
}
