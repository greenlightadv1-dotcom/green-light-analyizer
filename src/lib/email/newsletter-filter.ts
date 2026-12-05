/**
 * Deterministic pre-filter for inbound mail: "is this a mass mailing?"
 *
 * Runs in the intake BEFORE any model call, a WHOIS lookup or a deal room, and
 * costs nothing. It exists because the older screener (ai/spam-filter.ts) only
 * refuses bulk mail that has no sponsorship wording at all, and a newsletter is
 * full of it: "creators", "$4.54", "partner", "your channel". A Suno product
 * update and an ExpressVPN Black Friday promo both became deals that way.
 *
 * Every rule here is a statement the SENDING system makes about itself (a
 * header, a sender address, a send-domain) or a measurable property of the body
 * (how much of it is footer). None is a guess about intent from prose.
 *
 * Gmail's own category labels (CATEGORY_PROMOTIONS, ...) are read from an
 * `X-Gmail-Labels` header when one exists. A forwarded copy normally carries
 * none, and CLAUDE.md §5 forbids the Gmail API that would give them to us, so
 * in practice the header rules do the work; the label check costs nothing and
 * helps if a header is ever present.
 *
 * Pure and dependency-free (no server-only), so it is unit-tested directly and
 * shared with the UI, which uses isUnreplyableSender to refuse a reply.
 */

export type PrefilterInput = {
  /** Normalised sender address, or null. */
  from: string | null;
  subject: string;
  bodyText: string;
  /** Lowercased header names -> values, as far as the provider gave them. */
  headers?: Record<string, string>;
};

export type PrefilterResult = {
  skip: boolean;
  /** Plain-language reasons, English, for the audit row. Empty when not skipped. */
  reasons: string[];
};

const BULK_LABELS = ["category_promotions", "category_updates", "category_forums", "category_social"];

/**
 * Local parts of mailings and no-reply robots, with an optional suffix
 * ("noreply-eu", "news.team", "marketing+uk").
 */
const BULK_LOCAL =
  /^(?:no[-_.]?reply|do[-_.]?not[-_.]?reply|newsletters?|news|mailer|mailing|updates?|marketing|promo(?:tion)?s?|digest|bulk|bounces?|mailer-daemon|postmaster)(?:[-_.+][a-z0-9._-]*)?$/i;

/** Local parts that cannot receive a reply at all (a subset of BULK_LOCAL). */
const NO_REPLY_LOCAL = /^(?:no[-_.]?reply|do[-_.]?not[-_.]?reply|bounces?|mailer-daemon|postmaster)(?:[-_.+][a-z0-9._-]*)?$/i;

/** Send-domain labels: news.brand.com, e.brand.com, mail.brand.com ... */
const BULK_SUBDOMAIN = new Set([
  "news", "newsletter", "newsletters", "mail", "mailer", "mailing", "e", "em", "email", "mkt", "marketing", "updates", "promo", "promos",
]);

function parts(address: string | null): { local: string; labels: string[] } | null {
  if (!address) return null;
  const at = address.lastIndexOf("@");
  if (at <= 0) return null;
  return {
    local: address.slice(0, at).trim().toLowerCase(),
    labels: address.slice(at + 1).trim().toLowerCase().split(".").filter(Boolean),
  };
}

/** The first label of a 3+ label domain when it is a mailing send-domain, else null. */
function bulkSubdomain(labels: string[]): string | null {
  return labels.length >= 3 && BULK_SUBDOMAIN.has(labels[0]) ? labels[0] : null;
}

/**
 * Why a sender address can't be written back to, or null when it can. The
 * reply UI and the reply server actions both ask this, so a mailing address is
 * never offered an AI draft or a send.
 */
export function unreplyableReason(address: string | null | undefined): "noReply" | "newsletter" | null {
  const p = parts(address ?? null);
  if (!p) return null;
  if (NO_REPLY_LOCAL.test(p.local)) return "noReply";
  if (BULK_LOCAL.test(p.local) || bulkSubdomain(p.labels)) return "newsletter";
  return null;
}

export function isUnreplyableSender(address: string | null | undefined): boolean {
  return unreplyableReason(address) !== null;
}

// --- body boilerplate -------------------------------------------------------

/** A line that is footer or mass-mailing furniture. */
const FOOTER_LINE =
  /unsubscribe|view (?:this )?(?:email |message )?(?:in|online|in your) ?browser|manage (?:your )?(?:email )?(?:preferences|subscription)|update (?:your )?(?:email )?preferences|you(?:'re| are) receiving this|why did i get this|no longer wish to receive|all rights reserved|^\s*©|privacy policy|terms of (?:service|use)|إلغاء\s?الاشتراك|الغاء\s?الاشتراك|لإيقاف استلام/i;

/** Phrases only a mass promotion uses. */
const PROMO = [
  /black friday/i,
  /cyber monday/i,
  /shop now/i,
  /sale ends?/i,
  /limited[- ]time (?:offer|deal)/i,
  /\bdon'?t miss (?:out|this)/i,
  /\d{1,3}\s?% off/i,
  /up to \d{1,3}\s?% (?:off|discount)/i,
  /(?:view|read) (?:this )?(?:email )?in (?:your )?browser/i,
  /what'?s new (?:in|at|this)/i,
  /تخفيضات|خصم يصل|عرض محدود|الجمعة البيضاء/i,
];

/** Minimum footer lines before the ratio test applies. */
const MIN_FOOTER_LINES = 4;
const FOOTER_RATIO = 0.35;
const PROMO_HITS = 3;

export function boilerplateReasons(body: string): string[] {
  const lines = body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const footer = lines.filter((l) => FOOTER_LINE.test(l)).length;
  const promo = PROMO.filter((re) => re.test(body)).length;
  const reasons: string[] = [];
  if (footer >= MIN_FOOTER_LINES && footer / lines.length >= FOOTER_RATIO) {
    reasons.push(`body is mostly unsubscribe/footer text (${footer} of ${lines.length} lines)`);
  }
  if (promo >= PROMO_HITS) reasons.push(`body reads as a mass promotion (${promo} promotional phrases)`);
  return reasons;
}

/**
 * Decide whether a delivery is a mailing and must create no deal. Reasons use
 * the wording held.ts keys on ("mailing-list", "cannot receive replies") so the
 * creator's held-mail panel can say why in their own language.
 */
export function prefilterEmail(input: PrefilterInput): PrefilterResult {
  const headers = input.headers ?? {};
  const reasons: string[] = [];

  if (headers["list-unsubscribe"] || headers["list-id"]) {
    reasons.push("carries mailing-list headers (List-Unsubscribe / List-ID)");
  }

  const precedence = headers["precedence"]?.toLowerCase().trim();
  if (precedence === "bulk" || precedence === "list" || precedence === "junk") {
    reasons.push(`sender marked it Precedence: ${precedence} (mailing-list)`);
  }

  const labels = (headers["x-gmail-labels"] ?? "").toLowerCase();
  const gmailCategory = BULK_LABELS.find((l) => labels.includes(l));
  if (gmailCategory) reasons.push(`Gmail filed it under ${gmailCategory.toUpperCase()} (mailing-list)`);

  const reason = unreplyableReason(input.from);
  if (reason === "noReply") reasons.push("sent from an address that cannot receive replies");
  else if (reason === "newsletter") reasons.push("sent from a newsletter or marketing address (mailing-list)");

  reasons.push(...boilerplateReasons(input.bodyText ?? "").map((r) => `${r} (mailing-list)`));

  return { skip: reasons.length > 0, reasons };
}
