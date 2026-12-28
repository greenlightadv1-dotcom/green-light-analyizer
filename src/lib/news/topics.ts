/**
 * News topics: what each taxonomy id (0033) means as a news search, and how a
 * creator's niche is detected (CLAUDE.md §51).
 *
 * `search` is the English wording sent to GDELT, which matches the machine-
 * translated text of articles in every language. `title` is what a headline's
 * own (untranslated) title must contain, in English or Arabic, before it is
 * stored: GDELT searches the whole article, so without this a "Free Fire"
 * search returns stories about fireworks and egg prices (checked live,
 * 2026-12-28). `detect` is extra wording seen in a channel profile.
 *
 * Ids without wording (other, just_chatting, variety, other_game) are never
 * searched. A term an admin adds later is searched by its English label.
 *
 * Pure — tested in news.test.ts.
 */

export type NewsTopic = { search: string[]; title: string[]; detect?: string[] };

export const NEWS_TOPICS: Record<string, NewsTopic> = {
  gaming: {
    search: ["video game", "video games", "gamers", "PlayStation", "Xbox", "Nintendo"],
    title: ["video game", "gaming", "gamer", "playstation", "xbox", "nintendo", "steam", "ألعاب الفيديو", "الالعاب الالكترونيه", "لعبه فيديو", "جيمرز", "بلايستيشن", "اكس بوكس", "نينتندو", "جيمنج"],
    detect: ["gaming", "game", "games", "gameplay", "gamer"],
  },
  esports: {
    search: ["esports", "e-sports"],
    title: ["esports", "e-sports", "الرياضات الالكترونيه", "بطوله العاب"],
    detect: ["esports", "tournament", "competitive"],
  },
  tech: {
    search: ["smartphone", "iPhone", "artificial intelligence", "Samsung Galaxy"],
    title: ["smartphone", "iphone", "android", "artificial intelligence", "samsung", "apple", "google", "laptop", "هاتف", "ايفون", "اندرويد", "الذكاء الاصطناعي", "سامسونج", "ابل", "تكنولوجيا", "تقنيه"],
    detect: ["tech", "technology", "phone", "unboxing", "gadget"],
  },
  entertainment: {
    search: ["Netflix", "box office", "new movie", "celebrity"],
    title: ["netflix", "movie", "film", "series", "celebrity", "box office", "فيلم", "مسلسل", "نتفليكس", "السينما", "فنان", "فنانه"],
    detect: ["entertainment", "comedy", "prank", "meme", "funny", "vlog"],
  },
  education: {
    search: ["education", "university students", "exams"],
    title: ["education", "university", "students", "exam", "التعليم", "الجامعه", "الطلاب", "امتحانات", "الثانويه العامه"],
    detect: ["education", "tutorial", "learn", "lesson", "course"],
  },
  lifestyle: {
    search: ["lifestyle trend", "fashion trend"],
    title: ["lifestyle", "fashion", "trend", "اسلوب حياه", "موضه", "ترند"],
    detect: ["lifestyle", "daily vlog", "fashion"],
  },
  beauty: {
    search: ["skincare", "makeup", "beauty brand"],
    title: ["skincare", "makeup", "beauty", "cosmetic", "العنايه بالبشره", "مكياج", "تجميل", "الجمال"],
    detect: ["beauty", "makeup", "skincare"],
  },
  fitness: {
    search: ["fitness", "workout", "gym"],
    title: ["fitness", "workout", "gym", "لياقه بدنيه", "تمارين", "جيم"],
    detect: ["fitness", "workout", "gym", "bodybuilding"],
  },
  finance: {
    search: ["stock market", "bitcoin", "gold price", "central bank"],
    title: ["stock", "bitcoin", "crypto", "gold price", "central bank", "dollar", "البورصه", "بيتكوين", "الدولار", "سعر الذهب", "البنك المركزي", "الاستثمار"],
    detect: ["finance", "money", "invest", "crypto", "trading"],
  },
  food: {
    search: ["recipe", "restaurant", "food trend"],
    title: ["recipe", "restaurant", "food", "chef", "وصفه", "مطعم", "اكلات", "طبخ", "شيف"],
    detect: ["food", "cooking", "recipe", "kitchen"],
  },
  travel: {
    search: ["tourism", "travel", "airline"],
    title: ["tourism", "travel", "airline", "flights", "سياحه", "سفر", "طيران", "رحلات"],
    detect: ["travel", "trip", "tourism"],
  },
  music: {
    search: ["new album", "new song", "concert"],
    title: ["album", "song", "concert", "singer", "music", "اغنيه", "البوم", "حفل", "مطرب", "مطربه", "الموسيقي"],
    detect: ["music", "song", "singing", "recitation", "cover"],
  },
  valorant: { search: ["Valorant"], title: ["valorant", "فالورانت"] },
  counter_strike: { search: ["Counter-Strike"], title: ["counter-strike", "counter strike", "cs2", "كاونتر سترايك"] },
  league_of_legends: { search: ["League of Legends"], title: ["league of legends", "ليج اوف ليجندز"] },
  dota2: { search: ["Dota 2"], title: ["dota", "دوتا"] },
  fortnite: { search: ["Fortnite"], title: ["fortnite", "فورتنايت"] },
  minecraft: { search: ["Minecraft"], title: ["minecraft", "ماينكرافت", "ماين كرافت"] },
  gta: { search: ["Grand Theft Auto", "GTA 6"], title: ["gta", "grand theft auto", "جي تي اي", "جراند ثفت اوتو"] },
  call_of_duty: { search: ["Call of Duty", "Warzone"], title: ["call of duty", "warzone", "كول اوف ديوتي", "وارزون"] },
  pubg: { search: ["PUBG"], title: ["pubg", "ببجي", "بابجي"] },
  free_fire: { search: ["Free Fire Garena", "Garena"], title: ["free fire", "garena", "فري فاير", "جارينا", "غارينا"], detect: ["freefire", "فري فاير"] },
  roblox: { search: ["Roblox"], title: ["roblox", "روبلوكس"] },
  ea_fc: { search: ["EA Sports FC"], title: ["ea sports fc", "ea fc", "fc 26", "fc 27", "فيفا", "اي ايه سبورتس"], detect: ["fifa", "fc 26", "fc 27", "fc mobile", "dream league"] },
  apex_legends: { search: ["Apex Legends"], title: ["apex legends", "ابيكس"] },
  rocket_league: { search: ["Rocket League"], title: ["rocket league", "روكيت ليج"] },
  mobile_legends: { search: ["Mobile Legends"], title: ["mobile legends", "موبايل ليجندز"] },
  genshin_impact: { search: ["Genshin Impact"], title: ["genshin", "جينشين"] },
};

/** At most this many niches per creator (the 0065 CHECK). */
export const NEWS_TERMS_MAX = 12;

/** Lowercase, Arabic letter variants folded, diacritics and tatweel removed, spaces collapsed. */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

const LATIN = /^[a-z0-9 .'-]+$/;

/** True when `phrase` appears in `text` as whole words (both already normalized). */
function hasPhrase(text: string, phrase: string): boolean {
  const p = normalizeText(phrase);
  if (!p) return false;
  if (!LATIN.test(p)) return text.includes(p);
  const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`).test(text);
}

/** The wording a term is searched with: its own, or an admin-added term's English label. */
export function topicFor(id: string, labelEn?: string | null): NewsTopic | null {
  const known = NEWS_TOPICS[id];
  if (known) return known;
  const label = (labelEn ?? "").trim();
  if (label.length < 3 || label.length > 60) return null;
  return { search: [label], title: [label] };
}

/** A headline is kept for a term only when its own title names the term. */
export function titleMatches(title: string, topic: NewsTopic): boolean {
  const t = normalizeText(title);
  return topic.title.some((p) => hasPhrase(t, p));
}

/**
 * The GDELT DOC 2.0 query for a topic: its English phrases ORed, in Arabic or
 * English sources only. GDELT refuses phrases under 3 characters and very long
 * queries, so both are bounded here.
 */
export function gdeltQuery(topic: NewsTopic): string | null {
  const phrases = [...new Set(topic.search.map((s) => s.replace(/["()]/g, "").trim()).filter((s) => s.length >= 3 && s.length <= 40))].slice(0, 6);
  if (!phrases.length) return null;
  const quoted = phrases.map((p) => (p.includes(" ") || p.includes("-") ? `"${p}"` : p));
  const words = quoted.length === 1 ? quoted[0] : `(${quoted.join(" OR ")})`;
  return `${words} (sourcelang:arabic OR sourcelang:english)`;
}

type ChannelProfileLike = { niche?: string | null; sub_niches?: string[] | null } | null | undefined;

/**
 * The creator's niches when they have not chosen any: their profile's own
 * categories and games first, then what their YouTube channel profile says.
 * Only ids that have news wording are returned.
 */
export function detectInterests(
  profile: { creator_categories?: string[] | null; creator_games?: string[] | null },
  channel: ChannelProfileLike,
  extraIds: string[] = [],
): string[] {
  const out: string[] = [];
  const add = (id: string) => {
    if (NEWS_TOPICS[id] && !out.includes(id) && out.length < NEWS_TERMS_MAX) out.push(id);
  };
  for (const id of [...(profile.creator_games ?? []), ...(profile.creator_categories ?? [])]) add(id);
  const text = normalizeText([channel?.niche ?? "", ...(channel?.sub_niches ?? [])].join(" | "));
  if (text) {
    // Games first: "Free Fire gameplay" is about Free Fire before it is about gaming.
    const all = Object.keys(NEWS_TOPICS);
    for (const id of [...all.filter(isGame), ...all.filter((x) => !isGame(x))]) {
      const t = NEWS_TOPICS[id];
      const words = [...(t.detect ?? []), ...(isGame(id) ? t.title : [])];
      if (words.some((w) => hasPhrase(text, w))) add(id);
    }
  }
  for (const id of extraIds) add(id);
  return out;
}

const CATEGORY_IDS = new Set(["gaming", "esports", "tech", "entertainment", "education", "lifestyle", "beauty", "fitness", "finance", "food", "travel", "music"]);
function isGame(id: string): boolean {
  return !CATEGORY_IDS.has(id);
}

/** Cleans a creator's chosen list: known, searchable, unique, bounded. */
export function cleanInterests(input: unknown, isKnown: (id: string) => boolean = (id) => Boolean(NEWS_TOPICS[id])): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const v of input) {
    if (typeof v !== "string") continue;
    const id = v.trim();
    if (!/^[a-z0-9_]{2,40}$/.test(id) || !isKnown(id) || out.includes(id)) continue;
    out.push(id);
    if (out.length >= NEWS_TERMS_MAX) break;
  }
  return out;
}
