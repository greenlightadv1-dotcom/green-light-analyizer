import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "@/lib/auth";
import type { Database } from "@/lib/types/database";
import { isProfileFresh, parseChannelProfile } from "@/lib/ai/channel-profile";
import { credentials, validAccessToken } from "@/lib/connect/server";
import { planNegotiation } from "@/lib/deals/negotiation-context";
import { readPrivateMinimum } from "@/lib/deals/negotiation";
import { senderLabel } from "@/lib/deals/sender-label";
import { siteUrl } from "@/lib/constants/site";
import { maskSensitiveData } from "@/lib/mask";
import { consumeRateLimit } from "@/lib/rate-limit";
import { LIST_FIELDS, TEXT_FIELDS, readStyle } from "@/lib/style/profile";
import { isCreatorLocked } from "@/lib/subscription";
import { loadStyle, saveStyle } from "@/lib/style/server";
import { EDITABLE_STATUSES, MAX_ITEMS_PER_CALL, pickPlanItem, planKey, readPlanEdit, readPlanItems, type PlanRow } from "./plan-input";
import { parseTikTokVideos, parseTwitchVideos, summarize, youtubeItem, type ContentItem } from "./content-core";
import {
  ToolError,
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
 * annotated readOnlyHint, except two writes the creator asks Claude for:
 * save_my_style (§47), which replaces their content style profile, and
 * add_to_content_plan (2026-12-28), which adds ideas to their own Content
 * Plan and skips any already planned (both readOnlyHint false,
 * destructiveHint false, idempotentHint true), and update_content_plan_item,
 * which edits one of their own plan items, and delete_content_plan_item
 * (2026-12-28), which deletes one only when the creator explicitly asks and
 * confirms (both destructiveHint true). Items can be named by their day.
 * None of them changes a deal. Every read is the service role scoped by
 * ctx.profile.id, which came from a verified access token and a live grant
 * (oauth-server.authenticateMcp), never from a tool argument.
 *
 * Offer analysis, fair prices and "Know your worth" are not computed here
 * (owner's decision, 2026-12-27): analyze_on_green_light returns links to the
 * site, and no tool returns the factors, weights or ranges behind a price or
 * a risk rating. Deal tools return only the results the deal room shows.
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

function creatorOnly(ctx: McpContext) {
  if (ctx.profile.role !== "creator") throw new ToolError("This tool is for creator accounts. Your Green Light account is a " + ctx.profile.role + " account.");
}

/** The content tools need an active subscription (lib/billing/free-tier.ts); deals and replies do not. */
function subscribed(ctx: McpContext) {
  if (isCreatorLocked(ctx.profile)) throw new ToolError("This tool needs an active Green Light subscription. Activate it on greenlightadvs.com under Subscription, then try again.");
}

async function charge(action: "mcp_call" | "style_write" | "content_plan_write", ctx: McpContext) {
  const limit = await consumeRateLimit(action, ctx.profile.id);
  if (!limit.allowed) throw new ToolError(limit.message);
}

function iso(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

// --- analyze on Green Light ------------------------------------------------------------

/**
 * Offer analysis, fair prices and "Know your worth" stay on the site (owner's
 * decision, 2026-12-27, CLAUDE.md §46): the connector computes no price and
 * returns no part of Green Light's pricing or risk method, only where to do it.
 */
const analyzeOnGreenLight: Tool<McpContext> = {
  definition: {
    name: "analyze_on_green_light",
    title: "Analyze an offer on Green Light",
    description:
      "Returns the links to Green Light's own pages for analyzing a sponsorship offer, seeing the creator's fair prices, and the public \"Know your worth\" calculator. " +
      "Green Light does offer analysis and pricing only on greenlightadvs.com, so this tool computes nothing and receives no offer text: give the person the right link. " +
      "Use it when someone asks Green Light to analyze an offer, rate its risk, or say what they should charge.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { title: "Analyze an offer on Green Light", readOnlyHint: true, openWorldHint: false },
  },
  async run(_args, ctx) {
    await charge("mcp_call", ctx);
    const site = siteUrl();
    return {
      analyze_an_offer: `${site}/analyzer`,
      your_fair_prices: `${site}/media-kit`,
      know_your_worth: `${site}/know-your-worth`,
      note: "Paste the offer on the Analyzer page: Green Light shows the fair price, the risk rating and the sender check there. Your fair price for each kind of sponsorship is on your Media Kit.",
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
    return { deal: dealRow(deal, me, names), messages, open_deal_room: `${siteUrl()}/inbox/${dealId}`, note: "Green Light hides phone numbers, emails and outside links in messages. Replies are sent only from the deal room on greenlightadvs.com." };
  },
};

// --- suggest_reply -------------------------------------------------------------------------

const suggestReply: Tool<McpContext> = {
  definition: {
    name: "suggest_reply",
    title: "Suggest a reply to a sponsor",
    description:
      "Returns a ready draft reply for one of the creator's deals, as the deal room on Green Light suggests it: the negotiation stage (discovery, proposal, counter, hold, accept_ready, agreed), the figures that are safe to state, the sponsor's latest words, and the draft. " +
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
    // Plain results only, as the deal room shows them: never the factors,
    // assumptions or ranges behind the rate (the method stays on the site).
    return {
      stage: plan.analysis.stage,
      sponsor_offer_usd: plan.analysis.sponsorOfferUsd,
      figures_safe_to_state: [...new Set(plan.allowedFigures)].sort((a, b) => a - b),
      sponsor_latest_message: maskSensitiveData(plan.latestSponsorText.slice(0, 3000)).maskedText,
      draft_reply: plan.template,
      sent: false,
      open_deal_room: `${siteUrl()}/inbox/${dealId}`,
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
    subscribed(ctx);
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
      "Use it to build on what the creator already planned instead of repeating it, before add_to_content_plan, and to get the item_id that update_content_plan_item needs. Creator accounts only.",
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
    subscribed(ctx);
    const today = new Date();
    const from = readDate(args, "from") ?? new Date(today.getTime() - 7 * DAY_MS).toISOString().slice(0, 10);
    const to = readDate(args, "to") ?? new Date(today.getTime() + 35 * DAY_MS).toISOString().slice(0, 10);
    const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;
    if (span < 0) throw new ToolError('"to" must be on or after "from".');
    if (span > 92) throw new ToolError("Ask for at most 92 days at a time.");
    await charge("mcp_call", ctx);
    const { data, error } = await ctx.admin
      .from("content_plan_items")
      .select("id, plan_date, status, source, title, idea, hook, scenes, script, thumbnail_brief")
      .eq("user_id", ctx.profile.id)
      .gte("plan_date", from)
      .lte("plan_date", to)
      .order("plan_date", { ascending: true })
      .limit(150);
    if (error) throw new ToolError("Your Content Plan could not be read right now. Try again later.");
    const items = (data ?? []).map((i) => ({
      item_id: i.id,
      date: i.plan_date,
      status: i.status,
      written_by: i.source === "ai" ? "ai" : "you",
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
      "It replaces the creator's previous style (the last 5 versions are kept). The creator can see, edit or delete it at greenlightadvs.com/my-style. Creator accounts only.",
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
    subscribed(ctx);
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
    subscribed(ctx);
    await charge("mcp_call", ctx);
    const saved = await loadStyle(ctx.profile.id);
    if (!saved) return { saved: false, note: "No style is saved yet. The creator can ask you to save one, or write it at greenlightadvs.com/my-style." };
    return { saved: true, written_by: saved.source === "claude" ? "claude" : "the_creator", saved_at: saved.savedAt, style: saved.style };
  },
};


// --- add_to_content_plan --------------------------------------------------------------

const addToContentPlan: Tool<McpContext> = {
  definition: {
    name: "add_to_content_plan",
    title: "Add to my content plan",
    description:
      "Adds video ideas to the creator's own Content Plan on greenlightadvs.com, one item per planned video on a day: a title, and optionally the idea, opening hook, scenes, script and thumbnail brief. " +
      "Call it when the creator asks to add, save or put a plan, a week or a month of ideas into Green Light. Read get_my_content_plan and get_my_style first, so new items follow their style and don't repeat what is planned. " +
      `Up to ${MAX_ITEMS_PER_CALL} items per call, dated from a week ago to a year ahead. An item with the same day and title as one already planned is skipped. ` +
      "Items are added as ideas; the creator edits, moves or deletes them on the Content Plan page. Nothing is posted anywhere. Creator accounts only.",
    inputSchema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          minItems: 1,
          maxItems: MAX_ITEMS_PER_CALL,
          items: {
            type: "object",
            properties: {
              date: { type: "string", description: "The day to plan it for, YYYY-MM-DD." },
              title: { type: "string", maxLength: 160, description: "The video's title." },
              idea: { type: "string", maxLength: 1000, description: "What the video is about." },
              hook: { type: "string", maxLength: 2000, description: "The opening lines." },
              script: { type: "string", maxLength: 20000, description: "A full script, if the creator asked for one." },
              thumbnail_brief: { type: "string", maxLength: 3000, description: "What the thumbnail shows." },
              scenes: {
                type: "array",
                maxItems: 30,
                items: {
                  type: "object",
                  properties: {
                    see: { type: "string", description: "What is on screen." },
                    say: { type: "string", description: "What is said." },
                    seconds: { type: "number", minimum: 0, maximum: 3600 },
                  },
                  required: ["see", "say"],
                  additionalProperties: false,
                },
              },
            },
            required: ["date", "title"],
            additionalProperties: false,
          },
        },
      },
      required: ["items"],
      additionalProperties: false,
    },
    annotations: { title: "Add to my content plan", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  async run(args, ctx) {
    creatorOnly(ctx);
    subscribed(ctx);
    const read = readPlanItems(args, new Date());
    if (!read.ok) throw new ToolError(read.error);
    await charge("mcp_call", ctx);
    await charge("content_plan_write", ctx);
    const dates = [...new Set(read.items.map((i) => i.plan_date))];
    const { data: existing, error: readError } = await ctx.admin
      .from("content_plan_items")
      .select("plan_date, title")
      .eq("user_id", ctx.profile.id)
      .in("plan_date", dates);
    if (readError) throw new ToolError("Your Content Plan could not be read right now. Try again later.");
    const seen = new Set((existing ?? []).map((e) => planKey(String(e.plan_date), String(e.title ?? ""))));
    const fresh = read.items.filter((i) => {
      const key = planKey(i.plan_date, i.title);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const skipped = read.items.length - fresh.length;
    if (fresh.length === 0) {
      return { added: 0, skipped_already_planned: skipped, see_and_edit_at: `${siteUrl()}/content-plan` };
    }
    const { data: kit } = await ctx.admin.from("media_kits").select("id").eq("creator_id", ctx.profile.id).eq("platform", "youtube").maybeSingle();
    const { error } = await ctx.admin.from("content_plan_items").insert(
      fresh.map((i) => ({ ...i, user_id: ctx.profile.id, media_kit_id: (kit?.id as string | undefined) ?? null, status: "idea" as const, source: "ai" as const })),
    );
    if (error) {
      throw new ToolError(
        error.message?.includes("content_plan:too_many")
          ? "The Content Plan is full (400 items). The creator can delete old items on greenlightadvs.com/content-plan first."
          : "Green Light could not save these items. Try again in a minute.",
      );
    }
    return {
      added: fresh.length,
      skipped_already_planned: skipped,
      days: [...new Set(fresh.map((i) => i.plan_date))].sort(),
      see_and_edit_at: `${siteUrl()}/content-plan`,
    };
  },
};


// --- finding a plan item --------------------------------------------------------------

const ITEM_LOOKUP_PROPS = {
  item_id: { type: "string", description: "The item_id from get_my_content_plan. Or give day instead." },
  day: { type: "string", description: "The day the item is planned for, YYYY-MM-DD, when the creator names a day instead of an item." },
  title_contains: { type: "string", maxLength: 160, description: "Words from the item's title, when that day has more than one item." },
} as const;

/**
 * The one item of the caller's own plan that the creator means: by item_id,
 * or by its day (and title words when the day has several). Never guesses:
 * when none or several match, the error lists that day's items so Claude
 * can ask the creator which one.
 */
async function findPlanItem(args: Record<string, unknown>, ctx: McpContext): Promise<PlanRow> {
  const hasId = typeof args.item_id === "string" && args.item_id !== "";
  if (hasId) {
    const id = readUuid(args, "item_id");
    const { data } = await ctx.admin.from("content_plan_items").select("id, plan_date, title, status").eq("id", id).eq("user_id", ctx.profile.id).maybeSingle();
    if (!data) throw new ToolError("No item with that id in your Content Plan. Use get_my_content_plan to see your items.");
    return { id: data.id as string, plan_date: String(data.plan_date), title: String(data.title ?? ""), status: String(data.status) };
  }
  const day = readDate(args, "day");
  if (!day) throw new ToolError('Give "item_id", or the "day" the item is planned for (YYYY-MM-DD).');
  const hint = readString(args, "title_contains", { max: 160 });
  const { data, error } = await ctx.admin
    .from("content_plan_items")
    .select("id, plan_date, title, status")
    .eq("user_id", ctx.profile.id)
    .eq("plan_date", day)
    .order("created_at", { ascending: true })
    .limit(50);
  if (error) throw new ToolError("Your Content Plan could not be read right now. Try again later.");
  const rows: PlanRow[] = (data ?? []).map((r) => ({ id: r.id as string, plan_date: String(r.plan_date), title: String(r.title ?? ""), status: String(r.status) }));
  const picked = pickPlanItem(rows, hint);
  if (picked.ok) return picked.item;
  if (!rows.length) throw new ToolError(`Nothing is planned on ${day}. Use get_my_content_plan to see the planned days.`);
  const list = picked.candidates.map((c) => `"${c.title}" (item_id ${c.id})`).join("; ");
  throw new ToolError(
    picked.reason === "several"
      ? `${day} has more than one item: ${list}. Ask the creator which one they mean, then call again with its item_id.`
      : `No item on ${day} matches "${hint}". That day has: ${list}. Ask the creator which one they mean.`,
  );
}

// --- update_content_plan_item ---------------------------------------------------------

const updateContentPlanItem: Tool<McpContext> = {
  definition: {
    name: "update_content_plan_item",
    title: "Edit an item in my content plan",
    description:
      "Edits one item of the creator's own Content Plan on greenlightadvs.com: its title, idea, hook, scenes, script, thumbnail brief, status (idea, drafting, ready, published) or day. Only the fields sent change; the rest stay as they are. " +
      "Call it when the creator asks to change, improve, move or finish an item they already planned, for example \"edit the idea on Friday\". Name the item by item_id from get_my_content_plan, or by its day (plus title_contains when that day has several); if more than one fits, ask the creator which one. Show the creator what you will change before you change a script or hook they wrote themselves. " +
      "To remove an item, use delete_content_plan_item instead. Creator accounts only.",
    inputSchema: {
      type: "object",
      properties: {
        ...ITEM_LOOKUP_PROPS,
        title: { type: "string", maxLength: 160, description: "The new title." },
        idea: { type: "string", maxLength: 1000 },
        hook: { type: "string", maxLength: 2000 },
        script: { type: "string", maxLength: 20000 },
        thumbnail_brief: { type: "string", maxLength: 3000 },
        scenes: {
          type: "array",
          maxItems: 30,
          items: {
            type: "object",
            properties: {
              see: { type: "string", description: "What is on screen." },
              say: { type: "string", description: "What is said." },
              seconds: { type: "number", minimum: 0, maximum: 3600 },
            },
            required: ["see", "say"],
            additionalProperties: false,
          },
        },
        status: { type: "string", enum: [...EDITABLE_STATUSES] },
        date: { type: "string", description: "Move it to this day, YYYY-MM-DD." },
      },
      additionalProperties: false,
    },
    annotations: { title: "Edit an item in my content plan", readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  async run(args, ctx) {
    creatorOnly(ctx);
    subscribed(ctx);
    const edit = readPlanEdit(args, new Date());
    if (!edit.ok) throw new ToolError(edit.error);
    await charge("mcp_call", ctx);
    await charge("content_plan_write", ctx);
    const item = await findPlanItem(args, ctx);
    const itemId = item.id;
    const { data, error } = await ctx.admin
      .from("content_plan_items")
      .update(edit.patch)
      .eq("id", itemId)
      .eq("user_id", ctx.profile.id)
      .select("id, plan_date, status, title")
      .maybeSingle();
    if (error || !data) throw new ToolError("Green Light could not save this change. Try again in a minute.");
    return {
      updated: true,
      changed: Object.keys(edit.patch).map((k) => (k === "plan_date" ? "date" : k)),
      item: { item_id: data.id, date: data.plan_date, status: data.status, title: data.title },
      see_and_edit_at: `${siteUrl()}/content-plan/${data.plan_date}`,
    };
  },
};


// --- delete_content_plan_item ---------------------------------------------------------

const deleteContentPlanItem: Tool<McpContext> = {
  definition: {
    name: "delete_content_plan_item",
    title: "Delete an item from my content plan",
    description:
      "Deletes one item from the creator's own Content Plan on greenlightadvs.com. It cannot be undone. " +
      "Call it only when the creator explicitly asks to delete or remove that item, for example \"delete the idea on Friday\". Never call it to tidy up, to replace an item (edit it with update_content_plan_item instead) or on your own idea. " +
      "Name the item by item_id from get_my_content_plan, or by its day (plus title_contains when that day has several); if more than one fits, ask the creator which one. Before calling, tell the creator the item's day and title and get their yes, then pass confirmed_by_creator: true. " +
      "One item per call. Creator accounts only.",
    inputSchema: {
      type: "object",
      properties: {
        ...ITEM_LOOKUP_PROPS,
        confirmed_by_creator: { type: "boolean", description: "true only after the creator said yes to deleting this exact item." },
      },
      required: ["confirmed_by_creator"],
      additionalProperties: false,
    },
    annotations: { title: "Delete an item from my content plan", readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  async run(args, ctx) {
    creatorOnly(ctx);
    if (args.confirmed_by_creator !== true) {
      throw new ToolError("Ask the creator to confirm deleting this item first (say its day and title), then call again with confirmed_by_creator: true.");
    }
    await charge("mcp_call", ctx);
    await charge("content_plan_write", ctx);
    const item = await findPlanItem(args, ctx);
    // Scoped to the caller twice: the lookup and the delete both match user_id.
    const { data, error } = await ctx.admin
      .from("content_plan_items")
      .delete()
      .eq("id", item.id)
      .eq("user_id", ctx.profile.id)
      .select("id");
    if (error || !data?.length) throw new ToolError("Green Light could not delete this item. Try again in a minute.");
    return {
      deleted: true,
      item: { date: item.plan_date, title: item.title },
      see_plan_at: `${siteUrl()}/content-plan`,
    };
  },
};

export const MCP_TOOLS: readonly Tool<McpContext>[] = [
  analyzeOnGreenLight,
  listMyDeals,
  getDeal,
  suggestReply,
  getMyContentStats,
  getMyContentPlan,
  addToContentPlan,
  updateContentPlanItem,
  deleteContentPlanItem,
  getMyStyle,
  saveMyStyle,
];
