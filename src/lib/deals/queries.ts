import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { EvaluationInput } from "@/lib/ai/types";
import { isVerifiedGeoFresh } from "@/lib/oauth/youtube-freshness";
import { kitPricingFields } from "@/lib/deals/rate-card";
import type {
  CountryShare,
  Database,
  SponsorshipType,
} from "@/lib/types/database";

export type DealChat = Database["public"]["Tables"]["deal_chats"]["Row"];
export type Message = Database["public"]["Tables"]["messages"]["Row"];

/**
 * Reads for the Deal Chat Room. Every query below goes through the *user's*
 * client, not the service role, so RLS is what decides which rooms and
 * messages come back — the filters here are for ordering and shape, never for
 * access control.
 */

/**
 * A deal as the list views need it. Everything but the two large JSONB
 * columns — `security_check` (a full WHOIS record plus a Safe Browsing
 * verdict per row) and `company_profile` (several paragraphs of generated
 * prose per row). Both are read only by the deal room's Company & Domain
 * Intelligence panel, never by the inbox or the dashboard, and shipping
 * either one down a list query would put kilobytes per deal on the wire for
 * a screen that renders none of it.
 */
export type DealChatListItem = Omit<DealChat, "security_check" | "company_profile"> & {
  /**
   * True when the intake's checks judged the sender harmful (lib/deals/harm.ts).
   * Read from two small JSON fields, not the whole security_check column.
   */
  harmful?: boolean;
};

const LIST_COLUMNS =
  "id, creator_id, company_id, sender_email, deal_status, offered_amount, recommended_price_usd, ai_evaluation, sponsorship_type, target_countries, created_at, is_likely_sponsorship";

/** Just the two fields the harmful flag needs, read as text out of security_check. */
const HARM_COLUMNS = "harm_verdict:security_check->sponsorVerdict->>verdict, harm_flagged:security_check->safeBrowsing->>flagged";

export async function listDealChats(): Promise<DealChatListItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("deal_chats")
    .select(`${LIST_COLUMNS}, ${HARM_COLUMNS}`)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as (DealChatListItem & { harm_verdict?: string | null; harm_flagged?: string | null })[];
  return rows.map(({ harm_verdict, harm_flagged, ...chat }) => ({
    ...chat,
    harmful: harm_verdict === "avoid" || harm_flagged === "true",
  }));
}

export async function getDealChat(chatId: string): Promise<DealChat | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("deal_chats")
    .select("*")
    .eq("id", chatId)
    .maybeSingle();
  return data ?? null;
}

export async function listMessages(chatId: string): Promise<Message[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("messages")
    .select("*")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true });
  return data ?? [];
}

/**
 * The most recent message the caller did not write — what a reply is actually
 * replying to.
 *
 * `sender_id is null` has to be included explicitly: a bare `neq` compares to
 * NULL and drops exactly the rows that matter most here, since both the
 * sponsor's relayed email and the Co-Pilot's own summary are stored with a
 * null sender (no platform account wrote them).
 *
 * Falls back to the thread's last message when every row is the caller's own.
 * That is the Manual Analyzer case: the creator pastes the sponsor's offer, so
 * the offer is stored under the creator's id even though the sponsor wrote it.
 */
export async function latestIncomingMessage(
  chatId: string,
  callerId: string,
): Promise<Message | null> {
  const supabase = await createClient();

  const { data: incoming } = await supabase
    .from("messages")
    .select("*")
    .eq("chat_id", chatId)
    .or(`sender_id.is.null,sender_id.neq.${callerId}`)
    .order("created_at", { ascending: false })
    .limit(1);

  if (incoming?.[0]) return incoming[0];

  const { data: fallback } = await supabase
    .from("messages")
    .select("*")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: false })
    .limit(1);

  return fallback?.[0] ?? null;
}

/**
 * Assembles the §7.4 evaluation payload for a creator.
 *
 * Picks the creator's strongest media kit (most reach) as the basis. If they
 * have connected several platforms, pricing off the largest is the closest
 * single-row approximation until the model takes a portfolio.
 *
 * The verified/declared split is preserved exactly: verified_top_countries is
 * passed through only when audience_verified is actually set on the row, so a
 * creator with no OAuth connection can never reach the evaluator as verified.
 */
export async function buildEvaluationInput(
  creatorId: string,
  deal: {
    sponsorship_type: SponsorshipType;
    target_countries: string[] | null;
    offer_text: string;
  },
): Promise<EvaluationInput> {
  const supabase = await createClient();
  const { data: kits } = await supabase
    .from("media_kits")
    .select("*")
    .eq("creator_id", creatorId)
    .order("avg_views", { ascending: false })
    .limit(1);

  const kit = kits?.[0];
  // Verified only while fresh: older than 30 days counts as unverified (G1).
  const audienceVerified = isVerifiedGeoFresh(kit);

  return {
    // Synced reach first, the follower count and the creator's own price (rate-card.ts).
    ...kitPricingFields(kit, deal.sponsorship_type),
    avg_ccv: kit?.avg_ccv ?? null,
    engagement_rate: kit?.engagement_rate ?? null,
    content_category: kit?.content_category ?? null,
    content_language: kit?.content_language ?? null,
    declared_top_countries: (kit?.declared_top_countries as CountryShare[] | null) ?? null,
    verified_top_countries: audienceVerified
      ? ((kit?.verified_top_countries as CountryShare[] | null) ?? null)
      : null,
    audience_verified: audienceVerified,
    sponsorship_type: deal.sponsorship_type,
    target_countries: deal.target_countries,
    offer_text: deal.offer_text,
  };
}
