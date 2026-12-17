/**
 * Sponsor verdict: trusted / needs_verification / avoid.
 *
 * Pure and free (no I/O, no model), like spam-filter.ts, so it can run on every
 * delivery and be tested on real-shaped mail. It answers a different question
 * from the screener: the screener asks "is this an offer at all?", this asks
 * "is the sender who they say they are?".
 *
 * Rubric derived from a read-only review of a creator's real inbox (2026-12):
 * the scams there were never anonymous, they were *brands from the wrong
 * place* — a famous name sent from a free or foreign mailbox, from a look-alike
 * domain, or from a domain that changed mid-thread. The genuine offers (Temu,
 * Razer, Hungry Studio) came from the company's own domain with a named
 * representative, a specific ask and payment terms.
 *
 * Three outcomes, lopsided on purpose:
 *   avoid               one hard signal is enough (a look-alike domain, a
 *                       password-protected file, "verify your YouTube" link…).
 *   trusted             needs positive proof: the brand's own domain, a prior
 *                       paid deal, or a corporate domain that is old enough
 *                       with a concrete offer. Absence of red flags is NOT
 *                       enough, because a clean-looking scam has no red flags.
 *   needs_verification  everything else — never a silent drop.
 */

export type SponsorVerdict = "trusted" | "needs_verification" | "avoid";

export type VerdictInput = {
  /** Normalized sender address, or null. */
  from: string | null;
  subject: string;
  bodyText: string;
  /** Sender domains of earlier messages in this same thread/room. */
  earlierSenderDomains?: string[];
  /** Age of the sender's domain in days when WHOIS knew it; null/undefined if not. */
  domainAgeDays?: number | null;
  /** True when Safe Browsing or a fraud list flagged the domain or a link. */
  flaggedByLookup?: boolean;
  /** Paid deals this creator already closed with this exact domain. */
  priorPaidDeals?: number;
  /** The creator's own handles/address, to catch "Hi <your-username>" templates. */
  creatorHandles?: string[];
};

export type VerdictReason = { code: string; weight: "avoid" | "verify" | "trust"; detail: string };

export type VerdictResult = {
  verdict: SponsorVerdict;
  reasons: VerdictReason[];
};

/** Brand → its real domains. Only brands whose domains are certain. */
const BRANDS: Record<string, { label: RegExp; domains: string[] }> = {
  razer: { label: /\brazer\b/i, domains: ["razer.com"] },
  temu: { label: /\btemu\b/i, domains: ["temu.com"] },
  hyperx: { label: /\bhyper-?x\b/i, domains: ["hyperx.com"] },
  oppo: { label: /\boppo\b/i, domains: ["oppo.com"] },
  redbull: { label: /\bred ?bull\b/i, domains: ["redbull.com"] },
  sennheiser: { label: /\bsennheiser\b/i, domains: ["sennheiser.com"] },
  monster: { label: /\bmonster energy\b/i, domains: ["monsterenergy.com"] },
  duolingo: { label: /\bduolingo\b/i, domains: ["duolingo.com"] },
  babbel: { label: /\bbabbel\b/i, domains: ["babbel.com"] },
  gymshark: { label: /\bgymshark\b/i, domains: ["gymshark.com"] },
  blockblast: { label: /\bblock blast\b/i, domains: ["blockblast.com", "hungrystudio.com"] },
  garena: { label: /\bgarena\b/i, domains: ["garena.com"] },
};

/**
 * Names that are a look-alike on their own when they sit inside a sender
 * domain that is not the owner's, even if the mail never names the brand:
 * no agency needs "freefire" in its own domain. Kept to the games whose
 * owner domain is certain. Not a text check: "Free Fire" in the body is
 * the creator's own niche and says nothing about the sender.
 */
const DOMAIN_LOOKALIKES: { token: string; owner: string; domains: string[] }[] = [
  { token: "freefire", owner: "Free Fire (Garena)", domains: ["garena.com"] },
  { token: "garena", owner: "Garena", domains: ["garena.com"] },
];

/** Mainstream personal mailboxes: a real rep may use one, so it only asks for proof. */
const PERSONAL_MAIL = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com",
  "yahoo.com", "icloud.com", "proton.me", "protonmail.com",
]);

/** Regional/free mailboxes that no brand's partnerships team sends from. */
const FOREIGN_FREE_MAIL = new Set([
  "libero.it", "alice.it", "wp.pl", "telia.com", "daum.net", "kakao.com",
  "sfr.fr", "email.cz", "post.cz", "zohomail.eu", "zohomail.com", "mail.ru",
  "yandex.ru", "gmx.com", "gmx.de", "web.de", "orange.fr", "t-online.de",
]);

/**
 * "Log in / grant access somewhere else": the phishing half of the scams.
 * Real sponsors never need the creator's account; they need a video.
 */
const ACCOUNT_ACCESS: RegExp[] = [
  /(register|sign ?up|log ?in|get started)[^.\n]{0,80}(verify|connect|link|authori[sz]e)[^.\n]{0,40}(youtube|channel|instagram|tiktok)/i,
  /verify your (youtube|channel)/i,
  /\b(sign|log) ?in (with|using|to) (the |your )?(google|gmail|youtube|instagram|tiktok|facebook|meta)\b[^.\n]{0,40}\baccount\b/i,
  /\b(approve|grant|allow|accept)\b[^.\n]{0,40}\b(permissions?|roles?)\b/i,
  /\b(channel|account) (management|manager|admin|owner) (permission|access|role)\b/i,
  /\b(add|invite) (us|our team|our (e-?mail|address))\b[^.\n]{0,30}\b(manager|owner|admin|editor)\b/i,
  /(?:سجّ?ل|ادخل)[^.\n]{0,30}(?:بحساب|بإيميل|بايميل|بجيميل)[^.\n]{0,30}(?:جوجل|يوتيوب|انستجرام|إنستجرام|تيك ?توك)/,
  /(?:ادينا|اديلنا|امنحنا|اعطنا|أعطنا|أضفنا|اضفنا)[^.\n]{0,40}(?:صلاحي[ةه]|مدير|ادمن|أدمن|مشرف)/,
];

/**
 * The creator is asked to pay first. Two shapes: "you (only) need to pay /
 * cover ... fee" (whoever the fee is for), and "pay ... <kind of> fee".
 * "We cover shipping" is the sponsor paying, so the verb alone is not enough.
 */
const FEE_KINDS = "registration|insurance|customs(?: clearance)?|clearance|shipping|delivery|activation|processing|verification|onboarding|membership|listing|release|handling|admin(?:istration)?|tax";
const UPFRONT_FEE: RegExp[] = [
  new RegExp(`(pay|send|transfer|deposit|wire)[^.\\n]{0,60}\\b(${FEE_KINDS}) ?(fee|cost|charge|deposit)s?\\b`, "i"),
  /\byou (?:only |just )?(?:need|have|will need) to (?:pay|cover|send|transfer|settle|wire)\b[^.\n]{0,60}\b(?:fees?|costs?|charges?|deposit)\b/i,
  /(?:لازم|محتاج|مطلوب|يجب|هتحتاج)[^.\n]{0,30}(?:تدفع|تحوّ?ل|دفع|تحويل)[^.\n]{0,40}(?:رسوم|مصاريف|تأمين|عمول[ةه])/,
];

/** The overpaid-cheque scam: money arrives, part of it must go back. */
const OVERPAYMENT: RegExp[] = [
  /\boverpa(?:id|yment)\b/i,
  /\brefund (?:us |me |him |her |them )?(?:the )?(?:difference|excess|extra|balance)\b/i,
  /\b(?:send|return|transfer|wire|forward)\b[^.\n]{0,20}\b(?:remaining|extra|excess|difference|balance)\b[^.\n]{0,40}\b(?:back|to (?:our|my|his|her|their|the) (?:editor|agent|team|accountant|partner|manager|designer|supplier))\b/i,
  /\bdeposit (?:it|the (?:cheque|check|payment))\b[^.\n]{0,80}\bkeep (?:your|the)\b/i,
  /رجّ?ع(?:لنا|لي|له)?[^.\n]{0,20}(?:الفرق|الزيادة)/,
];

/** Money that cannot be traced or reversed, asked for in a direction that costs the creator. */
const UNTRACEABLE_METHOD = "(?:western union|moneygram|usdt|bitcoin|btc|crypto ?wallet|gift ?cards?|google play cards?|itunes cards?|steam (?:gift )?cards?)";
// Same sentence, and a word that says the creator is the one paying. "We pay
// in USDT" from a sponsor is a payout, not this.
const UNTRACEABLE_PURPOSE = "(?:agent|refund|balance|difference|clearance|accepts?)";
const UNTRACEABLE: RegExp[] = [
  new RegExp(`\\b${UNTRACEABLE_METHOD}\\b[^.\\n]{0,80}\\b${UNTRACEABLE_PURPOSE}\\b`, "i"),
  new RegExp(`\\b${UNTRACEABLE_PURPOSE}\\b[^.\\n]{0,80}\\b${UNTRACEABLE_METHOD}\\b`, "i"),
  /(?:كروت جوجل بلاي|بطاقات هدايا|بيتكوين)[^.\n]{0,60}(?:الفرق|الباقي|رسوم)|(?:الفرق|الباقي|رسوم)[^.\n]{0,60}(?:كروت جوجل بلاي|بطاقات هدايا|بيتكوين)/,
];

const NEW_DOMAIN_DAYS = 180;
const ESTABLISHED_DOMAIN_DAYS = 365;

export function domainOf(address: string | null): string | null {
  if (!address) return null;
  const at = address.lastIndexOf("@");
  return at < 0 ? null : address.slice(at + 1).toLowerCase().trim() || null;
}

function isOrUnder(domain: string, root: string): boolean {
  return domain === root || domain.endsWith(`.${root}`);
}

export function judgeSponsor(input: VerdictInput): VerdictResult {
  const reasons: VerdictReason[] = [];
  const add = (code: string, weight: VerdictReason["weight"], detail: string) =>
    reasons.push({ code, weight, detail });

  const domain = domainOf(input.from);
  const subject = input.subject ?? "";
  const body = input.bodyText ?? "";
  const head = `${subject}\n${body.slice(0, 600)}`;
  const text = `${subject}\n${body}`;

  const foreignFree = !!domain && FOREIGN_FREE_MAIL.has(domain);
  const personalMail = !!domain && PERSONAL_MAIL.has(domain);

  // --- brand vs. domain -----------------------------------------------------
  let officialBrandDomain = false;
  for (const [name, brand] of Object.entries(BRANDS)) {
    if (!brand.label.test(head)) continue;
    if (!domain) continue;
    if (brand.domains.some((d) => isOrUnder(domain, d))) {
      officialBrandDomain = true;
      add("brand_domain_match", "trust", `${name}: sent from the brand's own domain`);
      continue;
    }
    // Look-alike: the brand's name is inside a domain that is not its own.
    if (domain.replace(/[^a-z0-9]/g, "").includes(name)) {
      add("lookalike_domain", "avoid", `${name}: ${domain} imitates the brand's domain`);
    } else if (foreignFree) {
      add("brand_from_foreign_free_mail", "avoid", `${name} offer sent from ${domain}, a free mailbox no brand team uses`);
    } else if (personalMail) {
      add("brand_from_personal_mail", "verify", `${name} offer sent from ${domain}; ask the sender to confirm from the company's address`);
    } else {
      add("brand_domain_mismatch", "verify", `${name} offer sent from ${domain}, which is not the brand's domain (may be an agency)`);
    }
  }

  if (domain && !reasons.some((r) => r.code === "lookalike_domain")) {
    const squashed = domain.replace(/[^a-z0-9]/g, "");
    for (const l of DOMAIN_LOOKALIKES) {
      if (squashed.includes(l.token) && !l.domains.some((d) => isOrUnder(domain, d))) {
        add("lookalike_domain", "avoid", `${l.owner}: ${domain} imitates the owner's domain`);
        break;
      }
    }
  }

  // --- thread hijack: the domain changed mid-conversation -------------------
  const earlier = (input.earlierSenderDomains ?? []).filter(Boolean);
  if (domain && earlier.length && !earlier.includes(domain) && !officialBrandDomain) {
    add("sender_domain_changed", "avoid", `thread started from ${earlier[0]} and continued from ${domain}`);
  }

  // --- hard text signals ----------------------------------------------------
  if (/(mega\.nz|mediafire\.com|dropbox\.com\/s\/|drive\.google\.com\/[^ ]*\/uc)/i.test(text)
      && /(password|🔒|winrar|7-?zip|archive tool|run as (an )?administrator)/i.test(text)) {
    add("protected_download", "avoid", "asks you to open a password-protected archive");
  }
  if (ACCOUNT_ACCESS.some((re) => re.test(text))) {
    add("account_access_request", "avoid", "asks you to log in or verify your channel on a third-party site");
  }
  if (UPFRONT_FEE.some((re) => re.test(text))) {
    add("upfront_fee", "avoid", "asks you to pay a fee before the deal");
  }
  if (OVERPAYMENT.some((re) => re.test(text))) {
    add("overpayment_refund", "avoid", "asks you to deposit a payment and send part of it back");
  }
  if (UNTRACEABLE.some((re) => re.test(text))) {
    add("untraceable_payment", "avoid", "wants money sent by gift cards, crypto or a money-transfer service");
  }
  if (/\b(proposal|creator|collaboration|offer|partnership)\s*#\s?\d{3,6}\b/i.test(subject)) {
    add("numbered_template", "avoid", "subject carries a serial number used by mass scam templates");
  }
  if (/came across your channel on \d{4}-\d{2}-\d{2}/i.test(text)) {
    add("timestamp_template", "avoid", "auto-generated 'we found your channel on <date and time>' text");
  }
  for (const handle of input.creatorHandles ?? []) {
    const h = handle.trim();
    if (h.length >= 5 && /\d/.test(h) && new RegExp(`\\bhi,? ${h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)) {
      add("username_greeting", "avoid", "greets your username instead of your name — mail-merge from a scraped list");
      break;
    }
  }
  if (input.flaggedByLookup) {
    add("lookup_flagged", "avoid", "the domain or a link in it is on a fraud or phishing list");
  }

  // --- soft signals ---------------------------------------------------------
  if (/unsubscribe|easykol|mailchimp|sendgrid/i.test(text) && /(reply|send) (me )?(your )?(budget|rate|rates)/i.test(text)) {
    add("mass_outreach", "verify", "agency mass outreach with no figure offered");
  }
  if (typeof input.domainAgeDays === "number" && input.domainAgeDays < NEW_DOMAIN_DAYS) {
    add("new_domain", "verify", `sender domain is only ${input.domainAgeDays} days old`);
  }

  // --- positive proof -------------------------------------------------------
  const paidBefore = (input.priorPaidDeals ?? 0) > 0;
  if (paidBefore) add("paid_before", "trust", "you were paid by this domain before");

  const hasFigureOrTerms =
    /(\$\s?\d|\busd\b|\d+\s?(working )?days|net ?\d{2}|payment (terms|is|within))/i.test(text);
  const hasSignature = /(manager|director|lead|partnerships?|marketing)\b[^\n]{0,40}\n?[^\n]{0,80}\b(www\.|https?:\/\/|tel|whatsapp|\+\d{6})/i.test(body)
    || /\n[A-Z][a-z]+ [A-Z][a-z]+\n[^\n]*(Manager|Director|Partnerships)/.test(body);
  const established = typeof input.domainAgeDays === "number" && input.domainAgeDays >= ESTABLISHED_DOMAIN_DAYS;
  const corporate = !!domain && !foreignFree && !personalMail;

  if (corporate && established && hasSignature && hasFigureOrTerms) {
    add("corporate_concrete", "trust", "established company domain, named representative with contact details and concrete terms");
  }

  // --- verdict --------------------------------------------------------------
  const hasAvoid = reasons.some((r) => r.weight === "avoid");
  const hasVerify = reasons.some((r) => r.weight === "verify");
  const hasTrust = reasons.some((r) => r.weight === "trust");

  let verdict: SponsorVerdict;
  if (hasAvoid) verdict = "avoid";
  else if (hasTrust && !hasVerify) verdict = "trusted";
  else verdict = "needs_verification";

  if (verdict === "needs_verification" && !hasVerify && !hasTrust) {
    add("no_proof", "verify", "nothing confirms who this is yet");
  }
  return { verdict, reasons };
}
