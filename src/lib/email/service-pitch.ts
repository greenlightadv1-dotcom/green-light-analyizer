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
