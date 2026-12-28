import type {
  AiEvaluation,
  CountryShare,
  SponsorshipType,
} from "@/lib/types/database";

/**
 * The evaluation payload — CLAUDE.md §7.4, field for field.
 *
 * Both the inbound-email pipeline (§5.4) and the Manual Analyzer (§5.1) build
 * this and hand it to the same function, so an offer that arrives by email and
 * one pasted into the analyzer are priced identically.
 */
export type EvaluationInput = {
  // Creator profile (§7.1)
  /** The platform of the kit being priced (a YouTube post is a Short; a TikTok view is cheaper). */
  platform?: string | null;
  /**
   * Average views the price is built on: the platform's own synced figure when
   * a daily sync is fresh, otherwise the creator's typed one
   * (market-rates.pricingReach).
   */
  avg_views: number | null;
  /**
   * What avg_views is: "shorts" when a YouTube Short is priced on the
   * channel's Shorts reach (v0.0.1, market-rates.pricingReach), "all" when it
   * is every recent upload's. Absent means "all".
   */
  views_kind?: "shorts" | "all";
  /** Where avg_views and followers came from (market-rates.pricingReach), for the price steps (v0.1.2). Never used in pricing or sent to the model. */
  views_source?: "synced" | "typed" | "none";
  followers_source?: "synced" | "typed" | "none";
  /** Subscribers/followers, for the follower floor (market-rates.followerFloorUsd). */
  followers?: number | null;
  /**
   * The creator's own price for this deliverable on this platform (their rate
   * card), USD. The owner's rule: it counts unless the stats price is higher.
   */
  creator_rate_usd?: number | null;
  avg_ccv: number | null;
  engagement_rate: number | null;
  content_category: string | null;
  content_language: string | null;

  /** Always present, always labelled self-reported in the UI (§7.2). */
  declared_top_countries: CountryShare[] | null;
  /** Only ever populated by an OAuth Analytics sync; null otherwise (§7.2). */
  verified_top_countries: CountryShare[] | null;
  audience_verified: boolean;

  // From the deal (§6.2)
  sponsorship_type: SponsorshipType;
  target_countries: string[] | null;
  offer_text: string;
  /**
   * What the sponsor offered, USD, when known (deal_chats.offered_amount's
   * source: extracted from the offer text, or entered by the company on
   * Discover). Only feeds the §7.4 high-value test (rules.highValueBasisUsd);
   * it is not added to the model prompt, which already reads the offer text.
   */
  offered_amount_usd?: number | null;
  /** Site language of the person reading the result: free-text fields are written in it (Arabic is written out; other languages get English). */
  locale?: string;
};

export type EvaluationResult = {
  /** Midpoint recommendation, USD. */
  recommended_price_usd: number;
  price_range_usd: { low: number; high: number };
  risk: AiEvaluation;
  /** Short plain-language justification shown to the creator. */
  reasoning: string;
  /** Which geo field carried the pricing — drives the UI's verified badge. */
  geo_basis: "verified" | "declared" | "none";
  /**
   * Which engine produced this. "heuristic" is the rule-based fallback, and
   * the UI must disclose it — presenting arithmetic as the AI Co-Pilot would
   * be a lie about the feature the product is sold on.
   */
  engine: "nvidia" | "heuristic";
  /**
   * True when the §7.4 verification cap downgraded the rating — i.e. the
   * engine said green, but the audience data behind it is self-reported and
   * the deal is high-value.
   */
  risk_capped: boolean;
};
