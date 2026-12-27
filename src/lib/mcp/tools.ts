import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "@/lib/auth";
import type { Database, SponsorshipType } from "@/lib/types/database";
import { evaluateOffer } from "@/lib/ai/evaluate";
import { isProfileFresh, parseChannelProfile } from "@/lib/ai/channel-profile";
import { credentials, validAccessToken } from "@/lib/connect/server";
import { SPONSORSHIP_TYPES } from "@/lib/deals/analysis-quote";
import { dealHarm } from "@/lib/deals/harm";
import { planNegotiation } from "@/lib/deals/negotiation-context";
import { readPrivateMinimum } from "@/lib/deals/negotiation";
import { evaluationInputFromKit, offerForecast, pickOfferKit, type ForecastKit } from "@/lib/deals/offer-forecast";
import { senderLabel } from "@/lib/deals/sender-label";
import { withSponsorVerdict } from "@/lib/deals/sponsor-check";
import { extractOfferedAmount } from "@/lib/email/parse";
import { maskSensitiveData } from "@/lib/mask";
import { consumeRateLimit } from "@/lib/rate-limit";
import { runSecurityCheck } from "@/lib/security/check";
import { creatorNetFromDollars } from "@/lib/wallet/money";
import { WORTH_AUDIENCES, WORTH_DELIVERABLES, WORTH_NICHES, WORTH_PLATFORMS, worthPrices, type WorthPlatform } from "@/lib/worth/calculator";
import { LIST_FIELDS, TEXT_FIELDS, readStyle } from "@/lib/style/profile";
import { loadStyle, saveStyle } from "@/lib/style/server";
import { parseTikTokVideos, parseTwitchVideos, summarize, youtubeItem, type ContentItem } from "./content-core";
import {
  ToolError,
  readCountries,
  readDate,
  readEnum,
  readNumber,
  readString,
  readUuid,
  type Tool,
} from "./protocol";

/**
 * The connector's tools (CLAUDE.md §46). Phase 1 is read-only by the owner's
 * decision: nothing here sends, pays or changes a deal, and every tool is
 * annotated readOnlyHint, except save_my_style (§47), the one write: it saves
 * the creator's own content style profile, when they ask Claude to, and
 * replaces their previous version (annotated readOnlyHint false,
 * destructiveHint false, idempotentHint true). Every read is the service role scoped by
 * ctx.profile.id, which came from a verified access token and a live grant
 * (oauth-server.authenticateMcp), never from a tool argument.
 *
 * Every price comes from the functions the site itself uses (fixedPrice via
 * offerForecast / evaluateOffer / worthPrices), so Claude and the site cannot
 * show two different numbers for the same thing.
 *
 * Privacy (Privacy Policy §4b): verified audience-country percentages from
 * YouTube Analytics are never returned, only whether the audience is
 * verified. Messages are returned as stored, already masked (§6.1). Nothing
 * a tool receives or returns is logged.
 */

export type McpContext = {
  profile: Profile;
  admin: SupabaseClient<Database>;
};

const DELIVERABLE_NOTE =
  "integration = a 60–90 s mention inside a video; video_dedicated = a whole video about the brand; post = a post or short video (a Short on YouTube); story_share = a story; live_mention = a mention during a live stream; other = anything else.";

function creatorOnly(ctx: McpContext) {
  if (ctx.profile.role !== "creator") throw new ToolError("This tool is for creator accounts. Your Green Light account is a " + ctx.profile.role + " account.");
}

async function charge(action: "ai_analyze_offer" | "mcp_call" | "style_write", ctx: McpContext) {
  const limit = await consumeRateLimit(action, ctx.profile.id);
  if (!limit.allowed) throw new ToolError(limit.message);
}

async function loadKits(ctx: McpContext): Promise<(ForecastKit & { id: string; platform: string; platform_handle?: string | null; channel_handle?: string | null })[]> {
  const { data } = await ctx.admin
    .from("media_kits")
    .select("*")
    .eq("creator_id", ctx.profile.id)
    .order("avg_views", { ascending: false, nullsFirst: false })
    .order("platform");
  return (data ?? []) as unknown as (ForecastKit & { id: string; platform: string })[];
}

function iso(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

// --- analyze_offer -----------------------------------------------------------------

const analyzeOffer: Tool<McpContext> = {
  definition: {
    name: "analyze_offer",
    title: "Analyze a sponsorship offer",
    description:
      "Prices a sponsorship offer the creator received and rates its risk (green, yellow or red) with Green Light's Deal Co-Pilot, the same analysis as the Analyzer page on greenlightadvs.com. " +
      "Use it when the creator pastes or describes an offer. The fair price comes from the creator's own connected platform stats. " +
      "When a sender email is given, the sender's domain is checked (domain age, Google Safe Browsing, known scam patterns). " +
      "Nothing is saved and no deal room is opened. Creator accounts only. " + DELIVERABLE_NOTE,
    inputSchema: {
      type: "object",
      properties: {
        offer_text: { type: "string", description: "The offer as the sponsor wrote it.", maxLength: 20000 },
        sponsorship_type: { type: "string", enum: [...SPONSORSHIP_TYPES], description: "What the sponsor is asking for." },
        sender_email: { type: "string", description: "The sponsor's email address, if known. Used only for the sender check.", maxLength: 320 },
        target_countries: { type: "array", items: { type: "string", pattern: "^[A-Za-z]{2}$" }, maxItems: 20, description: "Countries the sponsor wants to reach, as two-letter codes (EG, SA, US)." },
        offered_amount_usd: { type: "number", minimum: 1, maximum: 1000000, description: "The amount offered in US dollars, if the text does not state it clearly." },
        language: { type: "string", enum: ["en", "ar"], description: "Language of the written explanation. Default en." },
      },
      required: ["offer_text", "sponsorship_type"],
      additionalProperties: false,
    },
    annotations: { title: "Analyze a sponsorship offer", readOnlyHint: true, openWorldHint: true },
  },
  async run(args, ctx) {
    creatorOnly(ctx);
    const offerText = readString(args, "offer_text", { required: true, max: 20000 }) as string;
    const type = readEnum(args, "sponsorship_type", SPONSORSHIP_TYPES, { required: true }) as SponsorshipType;
    const sender = readString(args, "sender_email", { max: 320 });
    if (sender && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender)) throw new ToolError('"sender_email" must be an email address.');
    const countries = readCountries(args, "target_countries");
    const typedAmount = readNumber(args, "offered_amount_usd", { min: 1, max: 1_000_000 });
    const language = readEnum(args, "language", ["en", "ar"] as const, { fallback: "en" }) as "en" | "ar";
    // The same quota as the Analyzer page: one analysis is one analysis, wherever it is asked for.
    await charge("ai_analyze_offer", ctx);

    const kit = pickOfferKit(await loadKits(ctx));
    const input = evaluationInputFromKit(kit, { sponsorship_type: type, target_countries: countries.length ? countries : null, offer_text: offerText });
    const offered = typedAmount ?? extractOfferedAmount(offerText) ?? null;
    const [evaluated, security] = await Promise.all([
      evaluateOffer({ ...input, offered_amount_usd: offered, locale: language }),
      sender ? runSecurityCheck(sender, offerText).catch(() => null) : Promise.resolve(null),
    ]);
    const checked = sender ? withSponsorVerdict({ sender, offerText, security }) : null;
    const risk = checked?.sponsorVerdict?.verdict === "avoid" ? "red" : evaluated.risk;
    const harm = checked ? dealHarm({ ai_evaluation: risk, security_check: checked }) : null;
    const position =
      offered === null ? null : offered < evaluated.price_range_usd.low ? "below_fair_range" : offered > evaluated.price_range_usd.high ? "above_fair_range" : "within_fair_range";
    const net = creatorNetFromDollars(offered ?? evaluated.recommended_price_usd);

    return {
      risk,
      recommended_price_usd: evaluated.recommended_price_usd,
      fair_range_usd: evaluated.price_range_usd,
      offered_amount_usd: offered,
      offer_vs_fair_range: position,
      creator_keeps_usd_after_green_light_fee: net ? net.netCents / 100 : null,
      fee_note: "Green Light's creator fee is 3% on deals agreed through Green Light (see greenlightadvs.com/how-money-works).",
      // A verified-audience explanation can quote shares derived from YouTube
      // Analytics (e.g. "70% of the audience sits in the target countries"),
      // which never leave Green Light (Privacy Policy §4b, §5).
      explanation:
        evaluated.geo_basis === "verified"
          ? "Priced from your verified audience and Green Light's market rate table (views, niche, deliverable, platform, audience countries, size and engagement). The full explanation is on the Analyzer page on greenlightadvs.com, because it quotes your YouTube Analytics audience figures."
          : evaluated.reasoning,
      priced_on_platform: kit?.platform ?? null,
      audience_geography_basis: evaluated.geo_basis,
      rating_capped_for_unverified_audience: evaluated.risk_capped,
      engine: evaluated.engine === "heuristic" ? "rules (the AI engine was not reachable)" : "ai",
      sender_check: security
        ? {
            domain: security.domain,
            trust_score_0_100: security.trustScore,
            domain_created_at: security.whois?.createdAt ?? null,
            flagged_by_google_safe_browsing: security.safeBrowsing ? security.safeBrowsing.flagged : null,
            verdict: checked?.sponsorVerdict?.verdict ?? null,
            reasons: [...security.reasons, ...(checked?.sponsorVerdict?.reasons ?? []).map((r) => r.detail)].slice(0, 10),
          }
        : null,
      warning: harm ? { level: harm.level, reasons: harm.reasons } : null,
      saved: false,
    };
  },
};

// --- get_my_rates --------------------------------------------------------------------

const getMyRates: Tool<McpContext> = {
  definition: {
    name: "get_my_rates",
    title: "Get my fair sponsorship prices",
    description:
      "Returns the creator's fair price for each kind of sponsorship on each connected platform, with the expected views per post, computed from their own Green Light media kit with the same pricing the site uses. " +
      "Use it to answer what the creator should charge, or to place sponsorship slots in a content plan. Creator accounts only. " + DELIVERABLE_NOTE,
    inputSchema: {
      type: "object",
      properties: {
        target_countries: { type: "array", items: { type: "string", pattern: "^[A-Za-z]{2}$" }, maxItems: 20, description: "Optional: price for a sponsor targeting these countries (two-letter codes)." },
      },
      additionalProperties: false,
    },
    annotations: { title: "Get my fair sponsorship prices", readOnlyHint: true, openWorldHint: false },
  },
  async run(args, ctx) {
    creatorOnly(ctx);
    const countries = readCountries(args, "target_countries");
    await charge("mcp_call", ctx);
    const kits = await loadKits(ctx);
    if (!kits.length) {
      return { platforms: [], note: "No platform is set up in your Green Light media kit yet. Connect a platform at greenlightadvs.com/media-kit." };
    }
    return {
      currency: "USD",
      platforms: kits.map((kit) => {
        const platform = kit.platform as WorthPlatform;
        const types = (WORTH_DELIVERABLES[platform] ?? SPONSORSHIP_TYPES.filter((t) => t !== "other")) as readonly SponsorshipType[];
        return {
          platform: kit.platform,
          handle: kit.platform_handle ?? kit.channel_handle ?? null,
          stats: {
            average_views: kit.avg_views ?? null,
            followers: kit.subscriber_count ?? kit.public_follower_count ?? kit.declared_follower_count ?? null,
            shorts_median_views: kit.shorts_median_views ?? null,
            average_live_viewers: kit.avg_ccv ?? null,
            category: kit.content_category ?? null,
            audience_verified: kit.audience_verified === true,
            synced_at: iso(kit.platform === "youtube" ? kit.youtube_stats_synced_at : kit.stats_synced_at),
          },
          prices: types.map((type) => {
            const f = offerForecast({ kit, type, targetCountries: countries });
            return {
              deliverable: type,
              recommended_usd: f.price?.recommendedUsd ?? null,
              fair_range_usd: f.price ? { low: f.price.lowUsd, high: f.price.highUsd } : null,
              price_set_by: f.price ? (f.price.basis === "creator" ? "your own rate card" : f.price.statsBasis ?? "stats") : null,
              expected_views: f.views.available
                ? { kind: f.views.kind, typical: f.views.typical, low: f.views.low, high: f.views.high, source: f.views.source }
                : { unavailable_reason: f.views.reason },
            };
          }),
        };
      }),
    };
  },
};

// --- calculate_worth --------------------------------------------------------------------

const calculateWorth: Tool<McpContext> = {
  definition: {
    name: "calculate_worth",
    title: "Know your worth calculator",
    description:
      "Green Light's \"Know your worth\" calculator: a fair price range per sponsorship type from numbers the person types (platform, followers, average views, niche, audience region). " +
      "Use it for a channel that is not connected to Green Light, or to compare scenarios. Numbers are treated as self-reported. " + DELIVERABLE_NOTE,
    inputSchema: {
      type: "object",
      properties: {
        platform: { type: "string", enum: [...WORTH_PLATFORMS] },
        followers: { type: "number", minimum: 0, maximum: 2000000000 },
        average_views: { type: "number", minimum: 0, maximum: 2000000000, description: "Average views per video or post. On Twitch and Kick: average live viewers." },
        shorts_views: { type: "number", minimum: 0, maximum: 2000000000, description: "YouTube only: average views of recent Shorts." },
        niche: { type: "string", enum: [...WORTH_NICHES], description: "What the content is about." },
        audience: { type: "string", enum: [...WORTH_AUDIENCES], description: "Where most of the audience is." },
      },
      required: ["platform", "niche", "audience"],
      additionalProperties: false,
    },
    annotations: { title: "Know your worth calculator", readOnlyHint: true, openWorldHint: false },
  },
  async run(args, ctx) {
    const platform = readEnum(args, "platform", WORTH_PLATFORMS, { required: true }) as WorthPlatform;
    const niche = readEnum(args, "niche", WORTH_NICHES, { required: true }) as string;
    const audience = readEnum(args, "audience", WORTH_AUDIENCES, { required: true }) as (typeof WORTH_AUDIENCES)[number];
    const followers = readNumber(args, "followers", { min: 0, max: 2_000_000_000 });
    const avgViews = readNumber(args, "average_views", { min: 0, max: 2_000_000_000 });
    const shorts = readNumber(args, "shorts_views", { min: 0, max: 2_000_000_000 });
    await charge("mcp_call", ctx);
    const prices = worthPrices({ platform, followers, avgViews, shortsViews: shorts, niche, audience });
    if (!prices.length) throw new ToolError("Give at least followers or average_views to price on.");
    return {
      currency: "USD",
      platform,
      prices: prices.map((p) => ({
        deliverable: p.type,
        recommended_usd: p.recommendedUsd,
        fair_range_usd: { low: p.lowUsd, high: p.highUsd },
        set_by: p.basis,
        shorts_priced_on_usual_views: p.shortsFallback,
      })),
      note: "Prices are for one deliverable and come from published market data adjusted for niche, region and size. A real offer also depends on the brand, its target countries and what it asks for.",
    };
  },
};

// --- list_my_deals ------------------------------------------------------------------------

const DEAL_STATUSES = ["new", "negotiating", "agreed", "paid", "disputed"] as const;

async function ownDeal(ctx: McpContext, dealId: string) {
  const { data } = await ctx.admin
    .from("deal_chats")
    .select("id, creator_id, company_id, sender_email, deal_status, offered_amount, recommended_price_usd, ai_evaluation, sponsorship_type, target_countries, created_at")
    .eq("id", dealId)
    .maybeSingle();
  const deal = data as Record<string, unknown> | null;
  // Only the creator or the company of the room, the same two parties RLS lets read it.
  if (!deal || (deal.creator_id !== ctx.profile.id && deal.company_id !== ctx.profile.id)) {
    throw new ToolError("No deal with that id in your Green Light account. Use list_my_deals to see your deals.");
  }
  return deal;
}

async function counterpartyNames(ctx: McpContext, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const { data } = await ctx.admin.from("profiles").select("id, full_name").in("id", unique);
  return new Map((data ?? []).map((p) => [p.id as string, (p.full_name as string) || ""]));
}

function dealRow(d: Record<string, unknown>, me: string, names: Map<string, string>) {
  const asCreator = d.creator_id === me;
  const counterparty = asCreator
    ? d.company_id
      ? names.get(d.company_id as string) || "A company on Green Light"
      : senderLabel(String(d.sender_email ?? ""))
    : names.get(d.creator_id as string) || "A creator on Green Light";
  return {
    deal_id: d.id,
    created_at: d.created_at,
    your_side: asCreator ? "creator" : "company",
    counterparty,
    source: d.company_id ? "in_app" : "email_or_analyzer",
    status: d.deal_status,
    deliverable: d.sponsorship_type,
    offered_amount_usd: d.offered_amount ?? null,
    recommended_price_usd: asCreator ? (d.recommended_price_usd ?? null) : undefined,
    risk: asCreator ? (d.ai_evaluation ?? null) : undefined,
    target_countries: d.target_countries ?? [],
  };
}

const listMyDeals: Tool<McpContext> = {
  definition: {
    name: "list_my_deals",
    title: "List my deals",
    description:
      "Lists the signed-in person's own deal rooms on Green Light, newest first: who the deal is with, its status (new, negotiating, agreed, paid, disputed), what is asked for, the amount offered and, for creators, Green Light's recommended price and risk rating. " +
      "Use deal_id with get_deal or suggest_reply.",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: [...DEAL_STATUSES], description: "Only deals with this status." },
        limit: { type: "integer", minimum: 1, maximum: 50, description: "How many deals to return (default 20)." },
      },
      additionalProperties: false,
    },
    annotations: { title: "List my deals", readOnlyHint: true, openWorldHint: false },
  },
  async run(args, ctx) {
    const status = readEnum(args, "status", DEAL_STATUSES);
    const limit = readNumber(args, "limit", { min: 1, max: 50, integer: true }) ?? 20;
    await charge("mcp_call", ctx);
    const me = ctx.profile.id;
    let query = ctx.admin
      .from("deal_chats")
      .select("id, creator_id, company_id, sender_email, deal_status, offered_amount, recommended_price_usd, ai_evaluation, sponsorship_type, target_countries, created_at")
      .or(`creator_id.eq.${me},company_id.eq.${me}`)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (status) query = query.eq("deal_status", status);
    const { data, error } = await query;
    if (error) throw new Error("deal_list_failed");
    const rows = (data ?? []) as Record<string, unknown>[];
    const names = await counterpartyNames(ctx, rows.flatMap((d) => [d.company_id as string, d.creator_id as string]).filter((id) => id && id !== me));
    return { deals: rows.map((d) => dealRow(d, me, names)), count: rows.length };
  },
};

// --- get_deal -----------------------------------------------------------------------------

const getDeal: Tool<McpContext> = {
  definition: {
    name: "get_deal",
    title: "Get one deal",
    description:
      "Returns one of the signed-in person's deal rooms with its latest messages (contact details are already hidden by Green Light) so Claude can follow the negotiation. Use a deal_id from list_my_deals.",
    inputSchema: {
      type: "object",
      properties: {
        deal_id: { type: "string", description: "The deal_id from list_my_deals." },
        messages: { type: "integer", minimum: 0, maximum: 30, description: "How many of the latest messages to include (default 15)." },
      },
      required: ["deal_id"],
      additionalProperties: false,
    },
    annotations: { title: "Get one deal", readOnlyHint: true, openWorldHint: false },
  },
  async run(args, ctx) {
    const dealId = readUuid(args, "deal_id");
    const count = readNumber(args, "messages", { min: 0, max: 30, integer: true }) ?? 15;
    await charge("mcp_call", ctx);
    const deal = await ownDeal(ctx, dealId);
    const me = ctx.profile.id;
    const names = await counterpartyNames(ctx, [deal.company_id as string, deal.creator_id as string].filter((id) => id && id !== me));
    let messages: { from: "you" | "other_side"; at: string; text: string }[] = [];
    if (count > 0) {
      const { data } = await ctx.admin
        .from("messages")
        .select("sender_id, message_text, created_at")
        .eq("chat_id", dealId)
        .order("created_at", { ascending: false })
        .limit(count);
      messages = (data ?? [])
        .reverse()
        .map((m) => ({
          from: m.sender_id === me ? "you" : "other_side",
          at: m.created_at as string,
          // Stored masked (§6.1); masked again in case an older row predates the rule.
          text: maskSensitiveData(String(m.message_text ?? "").slice(0, 2000)).maskedText,
        }));
    }
    return { deal: dealRow(deal, me, names), messages, note: "Green Light hides phone numbers, emails and outside links in messages. Replies are sent only from the deal room on greenlightadvs.com." };
  },
};

// --- suggest_reply -------------------------------------------------------------------------

const suggestReply: Tool<McpContext> = {
  definition: {
    name: "suggest_reply",
    title: "Suggest a reply to a sponsor",
    description:
      "Returns Green Light's negotiation plan for one of the creator's deals: the stage (discovery, proposal, counter, hold, accept_ready, agreed), the target price and range from the creator's own stats, the figures that are safe to state, the sponsor's latest words, and a ready draft reply. " +
      "Nothing is sent: the creator copies the reply into the deal room themselves. Creator accounts only. " +
      "private_minimum_usd, if given, only keeps the draft above it; it is never stored, logged or returned.",
    inputSchema: {
      type: "object",
      properties: {
        deal_id: { type: "string", description: "The deal_id from list_my_deals." },
        private_minimum_usd: { type: "number", minimum: 1, maximum: 1000000, description: "Optional lowest amount the creator would accept. Never stored or shown to the sponsor." },
      },
      required: ["deal_id"],
      additionalProperties: false,
    },
    annotations: { title: "Suggest a reply to a sponsor", readOnlyHint: true, openWorldHint: false },
  },
  async run(args, ctx) {
    creatorOnly(ctx);
    const dealId = readUuid(args, "deal_id");
    const minimumRaw = readNumber(args, "private_minimum_usd", { min: 1, max: 1_000_000 });
    await charge("mcp_call", ctx);
    const deal = await ownDeal(ctx, dealId);
    if (deal.creator_id !== ctx.profile.id) throw new ToolError("Only the creator of this deal can get a suggested reply.");
    const [{ data: chat }, { data: messages }] = await Promise.all([
      ctx.admin.from("deal_chats").select("*").eq("id", dealId).maybeSingle(),
      ctx.admin.from("messages").select("sender_id, message_text").eq("chat_id", dealId).order("created_at", { ascending: true }).limit(200),
    ]);
    if (!chat) throw new ToolError("This deal could not be read. Try again.");
    const plan = await planNegotiation({
      chat,
      profile: { id: ctx.profile.id, base_rate_usd: ctx.profile.base_rate_usd ?? null },
      messages: messages ?? [],
      privateMinimumUsd: minimumRaw === null ? null : readPrivateMinimum(String(minimumRaw)),
      client: ctx.admin,
    });
    return {
      stage: plan.analysis.stage,
      target_usd: plan.analysis.targetUsd,
      quoted_range_usd: plan.analysis.rangeUsd,
      sponsor_offer_usd: plan.analysis.sponsorOfferUsd,
      figures_safe_to_state: [...new Set(plan.allowedFigures)].sort((a, b) => a - b),
      how_the_rate_was_set: plan.analysis.factors.map((f) => ({ factor: f.label, value: f.value, source: f.provenance })),
      assumptions: plan.analysis.assumptions,
      missing_information: plan.analysis.missing,
      sponsor_latest_message: maskSensitiveData(plan.latestSponsorText.slice(0, 3000)).maskedText,
      draft_reply: plan.template,
      sent: false,
      rules: "State no price other than figures_safe_to_state. Keep contact details out: Green Light bans moving a deal off the platform. The creator sends the reply from the deal room.",
    };
  },
};

// --- get_my_content_stats ---------------------------------------------------------------------

const CONTENT_PLATFORMS = ["youtube", "tiktok", "twitch"] as const;
type ContentPlatform = (typeof CONTENT_PLATFORMS)[number];

async function youtubeContent(ctx: McpContext, limit: number) {
  const { data: kit } = await ctx.admin
    .from("media_kits")
    .select("id, channel_profile, channel_profile_updated_at, recent_videos_complete, youtube_stats_synced_at")
    .eq("creator_id", ctx.profile.id)
    .eq("platform", "youtube")
    .maybeSingle();
  if (!kit) return { status: "not_connected" as const };
  const { data: rows } = await ctx.admin
    .from("media_kit_videos")
    .select("video_id, title, published_at, view_count, like_count, comment_count")
    .eq("media_kit_id", kit.id)
    .order("published_at", { ascending: false })
    .limit(50);
  const items = (rows ?? []).map((r) => youtubeItem(r as Parameters<typeof youtubeItem>[0]));
  if (!items.length) return { status: "no_videos_synced" as const };
  const profile = isProfileFresh(kit.channel_profile_updated_at as string | null) ? parseChannelProfile(kit.channel_profile) : null;
  return {
    status: "ok" as const,
    synced_at: iso(kit.youtube_stats_synced_at),
    channel_style: profile
      ? {
          niche: profile.niche,
          sub_niches: profile.sub_niches,
          language: profile.language,
          dialect: profile.dialect,
          title_style: profile.title_style,
          formats: profile.formats,
          typical_length: profile.typical_length,
          audience: profile.audience,
          thumbnail_style: profile.thumbnail_style ?? null,
          note: "Green Light's AI summary of the channel, built from its public titles and statistics.",
        }
      : null,
    summary: summarize(items, new Date(), kit.recent_videos_complete === true),
    recent: items.slice(0, limit),
  };
}

async function liveContent(ctx: McpContext, platform: "tiktok" | "twitch", limit: number) {
  const creds = credentials(platform);
  if (!creds) return { status: "not_available" as const };
  const access = await validAccessToken(ctx.profile.id, platform, creds);
  if (!access) return { status: "not_connected" as const };
  let items: ContentItem[] | null = null;
  try {
    if (platform === "tiktok") {
      const fields = "id,title,video_description,duration,create_time,view_count,like_count,comment_count,share_count";
      const res = await fetch(`https://open.tiktokapis.com/v2/video/list/?fields=${fields}`, {
        method: "POST",
        headers: { authorization: `Bearer ${access.token}`, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ max_count: 20 }),
        signal: AbortSignal.timeout(10_000),
      });
      items = res.ok ? parseTikTokVideos(await res.json()) : null;
    } else {
      if (!access.externalId) return { status: "not_connected" as const };
      const res = await fetch(`https://api.twitch.tv/helix/videos?user_id=${encodeURIComponent(access.externalId)}&first=20`, {
        headers: { authorization: `Bearer ${access.token}`, "client-id": creds.clientId, accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      items = res.ok ? parseTwitchVideos(await res.json()) : null;
    }
  } catch {
    items = null;
  }
  if (items === null) return { status: "unavailable" as const, note: `${platform} did not answer. Try again later.` };
  if (!items.length) return { status: "no_videos" as const };
  return { status: "ok" as const, read_at: new Date().toISOString(), summary: summarize(items, new Date()), recent: items.slice(0, limit) };
}

const getMyContentStats: Tool<McpContext> = {
  definition: {
    name: "get_my_content_stats",
    title: "Get my recent content and style",
    description:
      "Returns the creator's recent uploads from the platforms connected to Green Light (YouTube, TikTok, Twitch): titles, dates, views, likes and comments, the best performers, posting rhythm, and for YouTube a summary of the channel's style (niche, language, dialect, title style, formats, typical length, audience). " +
      "Use it to plan content that matches the creator's own style. Counts come only from the platforms; a missing count is null. Instagram is not available yet. Creator accounts only.",
    inputSchema: {
      type: "object",
      properties: {
        platform: { type: "string", enum: ["all", ...CONTENT_PLATFORMS], description: "One platform, or all (default)." },
        limit: { type: "integer", minimum: 1, maximum: 30, description: "Recent uploads per platform (default 15)." },
      },
      additionalProperties: false,
    },
    annotations: { title: "Get my recent content and style", readOnlyHint: true, openWorldHint: true },
  },
  async run(args, ctx) {
    creatorOnly(ctx);
    const which = readEnum(args, "platform", ["all", ...CONTENT_PLATFORMS] as const, { fallback: "all" }) as "all" | ContentPlatform;
    const limit = readNumber(args, "limit", { min: 1, max: 30, integer: true }) ?? 15;
    await charge("mcp_call", ctx);
    const wanted = which === "all" ? CONTENT_PLATFORMS : [which];
    const results = await Promise.all(
      wanted.map(async (p) => [p, p === "youtube" ? await youtubeContent(ctx, limit) : await liveContent(ctx, p, limit)] as const),
    );
    return {
      platforms: Object.fromEntries(results),
      instagram: { status: "not_available", note: "Instagram connects after Meta's review." },
      connect_more: "Connect platforms at greenlightadvs.com/media-kit.",
    };
  },
};

// --- get_my_content_plan ---------------------------------------------------------------------

const DAY_MS = 86_400_000;

const getMyContentPlan: Tool<McpContext> = {
  definition: {
    name: "get_my_content_plan",
    title: "Get my content plan",
    description:
      "Returns the creator's Content Plan from greenlightadvs.com for a date range: each planned item's date, status (idea, drafting, ready, published), title, idea and opening hook. " +
      "Use it to build on what the creator already planned instead of repeating it. Read-only: Claude cannot add to the plan. Creator accounts only.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", description: "First day, YYYY-MM-DD (default 7 days ago)." },
        to: { type: "string", description: "Last day, YYYY-MM-DD (default 35 days from today). At most 92 days after from." },
      },
      additionalProperties: false,
    },
    annotations: { title: "Get my content plan", readOnlyHint: true, openWorldHint: false },
  },
  async run(args, ctx) {
    creatorOnly(ctx);
    const today = new Date();
    const from = readDate(args, "from") ?? new Date(today.getTime() - 7 * DAY_MS).toISOString().slice(0, 10);
    const to = readDate(args, "to") ?? new Date(today.getTime() + 35 * DAY_MS).toISOString().slice(0, 10);
    const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;
    if (span < 0) throw new ToolError('"to" must be on or after "from".');
    if (span > 92) throw new ToolError("Ask for at most 92 days at a time.");
    await charge("mcp_call", ctx);
    const { data, error } = await ctx.admin
      .from("content_plan_items")
      .select("plan_date, status, source, title, idea, hook, scenes, script, thumbnail_brief")
      .eq("user_id", ctx.profile.id)
      .gte("plan_date", from)
      .lte("plan_date", to)
      .order("plan_date", { ascending: true })
      .limit(150);
    if (error) throw new ToolError("Your Content Plan could not be read right now. Try again later.");
    const items = (data ?? []).map((i) => ({
      date: i.plan_date,
      status: i.status,
      written_by: i.source === "ai" ? "green_light_ai" : "you",
      title: i.title,
      idea: i.idea,
      hook: String(i.hook ?? "").slice(0, 600),
      scenes: Array.isArray(i.scenes) ? i.scenes.length : 0,
      has_script: Boolean(i.script),
      thumbnail_brief: String(i.thumbnail_brief ?? "").slice(0, 300),
    }));
    return { from, to, items, count: items.length, edit_at: "greenlightadvs.com/content-plan" };
  },
};


// --- creator style profile (§47) -------------------------------------------------------

const STYLE_SCHEMA_PROPS = {
  ...Object.fromEntries(Object.entries(TEXT_FIELDS).map(([k, max]) => [k, { type: "string", maxLength: max }])),
  ...Object.fromEntries(Object.entries(LIST_FIELDS).map(([k, l]) => [k, { type: "array", items: { type: "string", maxLength: l.length }, maxItems: l.items }])),
};

const saveMyStyle: Tool<McpContext> = {
  definition: {
    name: "save_my_style",
    title: "Save my content style to Green Light",
    description:
      "Saves the creator's content style profile to their own Green Light account, so Green Light's Content Plan, daily idea and reply drafts follow their style. " +
      "Call it only when the creator asks to save or update their style in Green Light. Write it from what the creator told you about how they make content: tone, audience, language and dialect, content types, topics, things they never do, posting times, title style, signature bits, which sponsors fit them, and other style notes. " +
      "Content and style only: do not include health, money, family or private life, beliefs, or contact details. Green Light drops any such item and reports what it dropped. " +
      "It replaces the creator's previous style (the last 5 versions are kept). The creator can see, edit or delete it in Settings on greenlightadvs.com. Creator accounts only.",
    inputSchema: {
      type: "object",
      properties: {
        tone: { ...STYLE_SCHEMA_PROPS.tone, description: "How they sound on camera and in titles." },
        audience: { ...STYLE_SCHEMA_PROPS.audience, description: "Who watches them." },
        language: { ...STYLE_SCHEMA_PROPS.language, description: "The language they make content in." },
        dialect: { ...STYLE_SCHEMA_PROPS.dialect, description: "The dialect, e.g. Egyptian Arabic." },
        content_types: { ...STYLE_SCHEMA_PROPS.content_types, description: "Kinds of videos or posts they make." },
        topics: { ...STYLE_SCHEMA_PROPS.topics, description: "Topics they cover." },
        avoid: { ...STYLE_SCHEMA_PROPS.avoid, description: "Things they never do or don't want suggested." },
        posting_times: { ...STYLE_SCHEMA_PROPS.posting_times, description: "When they usually post." },
        title_style: { ...STYLE_SCHEMA_PROPS.title_style, description: "How they write titles." },
        signature: { ...STYLE_SCHEMA_PROPS.signature, description: "Catchphrases, recurring bits, intros and outros." },
        sponsorship_fit: { ...STYLE_SCHEMA_PROPS.sponsorship_fit, description: "Which sponsors fit them and which don't." },
        notes: { ...STYLE_SCHEMA_PROPS.notes, description: "Anything else about their content style." },
      },
      additionalProperties: false,
    },
    annotations: { title: "Save my content style to Green Light", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  async run(args, ctx) {
    creatorOnly(ctx);
    const read = readStyle(args);
    if (!read.ok) throw new ToolError(read.error);
    await charge("style_write", ctx);
    const saved = await saveStyle(ctx.profile.id, read.style, "claude");
    if (!saved.ok) {
      throw new ToolError(saved.reason === "not_ready" ? "Saving a style is not switched on in Green Light yet." : "Green Light could not save the style. Try again in a minute.");
    }
    return {
      saved: true,
      style: read.style,
      dropped: read.dropped.map((d) => ({
        field: d.field,
        why: d.reason === "personal" ? "looked like a personal matter (health, money, family, private life or beliefs), not content style" : d.reason === "too_many" ? "too many items; the first ones were kept" : "not text",
      })),
      see_and_edit_at: "greenlightadvs.com/settings",
    };
  },
};

const getMyStyle: Tool<McpContext> = {
  definition: {
    name: "get_my_style",
    title: "Get my saved content style",
    description:
      "Returns the content style profile the creator saved in Green Light (tone, audience, language, content types, topics, what they avoid, posting times, title style, signature bits, sponsor fit, notes), or says none is saved. " +
      "Use it before planning content, or before updating the style with save_my_style. Creator accounts only.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { title: "Get my saved content style", readOnlyHint: true, openWorldHint: false },
  },
  async run(_args, ctx) {
    creatorOnly(ctx);
    await charge("mcp_call", ctx);
    const saved = await loadStyle(ctx.profile.id);
    if (!saved) return { saved: false, note: "No style is saved yet. The creator can ask you to save one, or write it in Settings on greenlightadvs.com." };
    return { saved: true, written_by: saved.source === "claude" ? "claude" : "the_creator", saved_at: saved.savedAt, style: saved.style };
  },
};

export const MCP_TOOLS: readonly Tool<McpContext>[] = [
  analyzeOffer,
  getMyRates,
  calculateWorth,
  listMyDeals,
  getDeal,
  suggestReply,
  getMyContentStats,
  getMyContentPlan,
  getMyStyle,
  saveMyStyle,
];
