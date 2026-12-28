/**
 * Typed shape of the Green Light schema (CLAUDE.md §10 + migrations 0002).
 *
 * Hand-written for now. Once the migrations are applied to the live project,
 * regenerate with:
 *   npx supabase gen types typescript --project-id <ref> > src/lib/types/database.ts
 */

import type { CompanyProfile } from "@/lib/ai/company-intel-types";
import type { SecurityCheckResult } from "@/lib/security/types";

export type Role = "creator" | "company" | "admin";
export type Region = "MENA" | "International";
export type SubscriptionPlan = "Starter" | "Pro" | "Elite";
export type Platform = "youtube" | "twitch" | "kick" | "instagram" | "tiktok" | "facebook";
export type DealStatus =
  | "new"
  | "negotiating"
  | "agreed"
  | "paid"
  | "disputed";
export type AiEvaluation = "green" | "yellow" | "red";
export type SponsorshipType =
  | "video_dedicated"
  | "integration"
  | "story_share"
  | "live_mention"
  | "post"
  | "other";

/** Shape stored in declared_top_countries / verified_top_countries (§10). */
export type CountryShare = { country: string; pct: number };

/**
 * One row of `public.creator_directory()` — the company-facing browse list
 * (migration 0010). Deliberately not a subset of Profile: the function's own
 * SQL never selects primary_email or inbound_alias, so there is no type-level
 * risk of a caller assuming this shape carries either.
 */
export type CreatorDirectoryEntry = {
  creator_id: string;
  full_name: string;
  region: Region | null;
  content_category: string | null;
  content_language: string | null;
  avg_views: number | null;
  avg_ccv: number | null;
  engagement_rate: number | null;
  declared_top_countries: CountryShare[] | null;
  /** Only non-null when the strongest kit is audience_verified. */
  verified_top_countries: CountryShare[] | null;
  audience_verified: boolean;
  platforms: Platform[] | null;
  /** Added by migration 0024; absent until it is applied. */
  avatar_url?: string | null;
  country?: string | null;
  creator_categories?: string[] | null;
  creator_games?: string[] | null;
  content_formats?: string[] | null;
  /** Self-reported starting rate (0017). */
  base_rate_usd?: number | null;
  verified_geo_synced_at?: string | null;
  stats_synced_at?: string | null;
  /** Public profile slug; the /p/<slug> page is public by design. */
  shareable_slug?: string | null;
};

/** A Get Started application (migration 0024). Service-role only. */
export type AccessRequest = {
  id: string;
  journey: "creator" | "company" | "company_representative";
  full_name: string;
  email: string;
  company_name: string | null;
  website: string | null;
  primary_platform: string | null;
  channel_handle: string | null;
  message: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  created_profile_id: string | null;
  /** 0039: when the applicant first opened a valid emailed link. Absent before 0039. */
  email_verified_at?: string | null;
};

/** A company account's link to another account acting for it (0024). */
export type CompanyMember = {
  member_id: string;
  company_id: string;
  member_role: "owner" | "representative";
  created_at: string;
  created_by: string | null;
};

/**
 * One row of `public.creator_public_profile(p_slug)` — the anon-readable
 * shareable-profile lookup (migration 0017). Not a subset of Profile for the
 * same reason as CreatorDirectoryEntry: the function's own SQL never selects
 * primary_email, inbound_alias, role or subscription fields.
 */
export type CreatorPublicProfile = {
  full_name: string;
  avatar_url: string | null;
  bio: string | null;
  country: string | null;
  primary_language: string | null;
  social_links: SocialLinks | null;
  base_rate_usd: number | null;
  platforms: Platform[] | null;
};

/** One row from consume_rate_limit() (migration 0019). */
export type RateLimitConsumption = {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
};

/** Shape stored in profiles.social_links (migration 0017). All optional. */
export type SocialLinks = {
  youtube?: string;
  instagram?: string;
  tiktok?: string;
  x?: string;
  twitch?: string;
};

type Profile = {
  id: string;
  full_name: string;
  role: Role;
  region: Region | null;
  subscription_plan: SubscriptionPlan | null;
  /** NULL = no expiry. Only the service-role client ever writes it. */
  subscription_expires_at: string | null;
  inbound_alias: string | null;
  /**
   * The alias held before the most recent rotation (migration 0020). Still
   * accepted by the §5.3 intake, so a Gmail forwarding rule pointing at it
   * keeps working. Server-written only.
   */
  previous_inbound_alias: string | null;
  /** Creator PII — must never reach a company's client (§6, §12). */
  primary_email: string;
  /** 0049: set by the server after the emailed code is confirmed. */
  email_verified_at?: string | null;
  /** 0057: the Terms / Privacy versions last accepted (lib/terms-consent.ts). Server-written only. */
  terms_accepted_version?: string | null;
  privacy_accepted_version?: string | null;
  terms_accepted_at?: string | null;
  must_change_password: boolean;
  /** Non-null = permanently banned (§6, §12). Only service_role writes it. */
  banned_at: string | null;
  banned_reason: string | null;
  /** 0032: 'active' | 'pending_verification' | 'rejected'. Absent before 0032 = active. Server-written only. */
  account_status?: AccountStatus;
  created_at: string | null;
  /** Creator-profile layer (migration 0017) — additive to §7, not a replacement. */
  bio: string | null;
  avatar_url: string | null;
  country: string | null;
  primary_language: string | null;
  /** Self-reported starting rate — not part of the §7.4 pricing evaluation. */
  base_rate_usd: number | null;
  social_links: SocialLinks | null;
  /** Public profile path: greenlightadvs.com/p/<slug>. */
  shareable_slug: string | null;
  whatsapp_number: string | null;
  whatsapp_notifications_enabled: boolean;
  /**
   * Creator taxonomy and company details (migration 0024, local until
   * applied). Optional because a database without 0024 does not return them;
   * every reader treats a missing value as empty.
   */
  creator_categories?: string[] | null;
  creator_games?: string[] | null;
  content_formats?: string[] | null;
  /** Sports, interests and specializations (0033). */
  creator_tags?: string[] | null;
  company_website?: string | null;
  company_industry?: string | null;
};

/** §5.3 inbound-delivery trail. provider_message_id is the idempotency key. */
type InboundEmail = {
  id: string;
  provider_message_id: string;
  to_alias: string | null;
  creator_id: string | null;
  chat_id: string | null;
  sender_email: string | null;
  status: "processed" | "unknown_alias" | "rejected" | "failed";
  /** Operator-facing note only — never the message body. */
  detail: string | null;
  /** Subject line only, truncated. The body is still never stored here (0021). */
  subject: string | null;
  /** Screener score 0-100 (0021). Null when the delivery never got screened. */
  spam_score: number | null;
  /** The screener rules that fired, in plain language. */
  spam_reasons: string[] | null;
  /** RFC Message-ID header of this delivery (0068), for threading the reply. */
  rfc_message_id?: string | null;
  /** Message ids before this one, space-separated (0068). */
  rfc_references?: string | null;
  created_at: string | null;
};

/** §6 masking-violation audit trail. Server-written, admin-readable. */
type ViolationLog = {
  id: string;
  profile_id: string;
  chat_id: string | null;
  message_id: string | null;
  /** Subset of 'email' | 'phone' | 'social'. */
  matched_rules: string[];
  /** Post-mask text. Raw contact details are never stored here. */
  redacted_excerpt: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  created_at: string | null;
};

type MediaKit = {
  id: string;
  creator_id: string | null;
  platform: Platform;
  /** Channel/handle on the platform — needed by the §9 basic-stats APIs. */
  platform_handle: string | null;
  avg_views: number | null;
  avg_ccv: number | null;
  engagement_rate: number | null;
  content_category: string | null;
  content_language: string | null;
  /** Always rendered with a visible "self-reported" tag (§7.2). */
  declared_top_countries: CountryShare[] | null;
  /** Only ever populated by an OAuth Analytics/Insights sync (§7.2). */
  verified_top_countries: CountryShare[] | null;
  audience_verified: boolean | null;
  analytics_oauth_connected: boolean | null;
  last_synced_at: string | null;
  /** 0023: when verified_top_countries was fetched; see youtube-freshness.ts. */
  verified_geo_synced_at: string | null;
  /** 0023: when the public YouTube stats below were fetched; see youtube-freshness.ts. */
  youtube_stats_synced_at: string | null;
  /** Subscribers (YouTube) or followers (Instagram). Non-NULL = synced (migration 0014). */
  subscriber_count: number | null;
  /** BIGINT column — a large channel's lifetime total can exceed INTEGER range. */
  channel_view_count: number | null;
  /** Video count (YouTube) or post count (Instagram) (migration 0016). */
  media_count: number | null;
  /** 0031: median views of the most recent YouTube uploads (synced), and its sample size. */
  recent_median_views?: number | null;
  /** The last sync returned the whole upload list (0035). */
  recent_videos_complete?: boolean | null;
  recent_views_sample?: number | null;
  /** 0058: median views of the newest YouTube Shorts (synced), and how many; null with fewer than three. */
  shorts_median_views?: number | null;
  shorts_views_sample?: number | null;
  /** 0060: the middle half (25th–75th percentile) of the views recent_median_views and shorts_median_views come from. Service role only. */
  recent_views_low?: number | null;
  recent_views_high?: number | null;
  shorts_views_low?: number | null;
  shorts_views_high?: number | null;
  /** 0046: AI summary of the channel, built from YouTube API data; rebuilt weekly, cleared at 29 days. */
  channel_profile?: unknown | null;
  channel_profile_updated_at?: string | null;
  /** 0046: the last daily ideas pushed, newest first ({idea, sent_at}[]). */
  recent_daily_ideas?: unknown | null;
  /** 0042: when the counts above last came from a connected Twitch/Kick/TikTok account. */
  stats_synced_at?: string | null;
  /** 0051 (Kick, official API at the last sync): active subscribers, paid and gifted. */
  paid_subscriber_count?: number | null;
  /** 0051: the gifted share of paid_subscriber_count. */
  gifted_subscriber_count?: number | null;
  /** 0052: the creator's own price per deliverable, USD ({"post": 150}); see lib/deals/rate-card.ts. */
  rate_card?: Partial<Record<string, number>> | null;
  /** 0053: followers as the creator typed them; priced on only when no fresh synced count exists. */
  declared_follower_count?: number | null;
  /** 0051: live state at the last sync. */
  live_now?: boolean | null;
  live_viewer_count?: number | null;
  live_title?: string | null;
  live_category?: string | null;
  /** 0051: followers from Kick's public channel page, NOT its official API. Never subscriber_count. */
  public_follower_count?: number | null;
  public_follower_count_at?: string | null;
  /** AI-generated, supplementary to content_category (migration 0016). */
  content_tags: string[] | null;
};

type DealChat = {
  id: string;
  creator_id: string | null;
  company_id: string | null;
  sender_email: string;
  deal_status: DealStatus | null;
  /** What the sponsor offered — never the platform's own suggestion (0018). */
  offered_amount: number | null;
  ai_evaluation: AiEvaluation | null;
  sponsorship_type: SponsorshipType | null;
  target_countries: string[] | null;
  created_at: string | null;
  /** Co-Pilot recommendation at creation time. Null on pre-0018 rows. */
  recommended_price_usd: number | null;
  /** service_role-written only — see 0003/0017's reasoning for ai_evaluation. */
  security_check: SecurityCheckResult | null;
  /** Always true for in-app/Manual-Analyzer deals; only email intake can set it false. */
  is_likely_sponsorship: boolean;
  /**
   * AI-GENERATED account of the sender's company (0021) — distinct from
   * `security_check`, which is measured. Null until a creator runs it.
   * service_role-written only.
   */
  company_profile: CompanyProfile | null;
};

type Message = {
  id: string;
  chat_id: string | null;
  sender_id: string | null;
  message_text: string;
  is_masked: boolean | null;
  /** Set once the message reached the company as platform email (§6). */
  relayed_at: string | null;
  relay_error: string | null;
  /** Relay lifecycle (0036). Absent before it is applied. */
  relay_status?: "queued" | "processing" | "sent" | "failed_retryable" | "failed_permanent" | null;
  relay_attempts?: number;
  relay_next_attempt_at?: string | null;
  relay_claimed_at?: string | null;
  relay_provider_id?: string | null;
  created_at: string | null;
};

export type AdminActionType =
  | "plan_change"
  | "region_change"
  | "role_change"
  | "ban"
  | "unban"
  | "renewal";

/** Audit trail for admin edits to an existing account (migration 0012). */
type AdminAction = {
  id: string;
  admin_id: string | null;
  target_profile_id: string | null;
  action: AdminActionType;
  old_value: string | null;
  new_value: string | null;
  created_at: string | null;
};

/**
 * Single-use trial/promo code (migration 0013). No RLS policy for
 * `authenticated` at all -- every read and write goes through
 * createAdminClient(), so this type is only ever used server-side.
 */
type PromoCode = {
  code: string;
  duration_days: number;
  target_plan: Extract<SubscriptionPlan, "Pro" | "Elite">;
  is_used: boolean;
  used_by: string | null;
  used_at: string | null;
  expires_at: string;
  created_by: string | null;
  created_at: string | null;
};

export type OAuthPlatform = "youtube" | "instagram";

/** Account-connection OAuth (0042): proves ownership and syncs public counts, never geography. */
export type ConnectPlatform = "twitch" | "kick" | "tiktok" | "facebook";

/** Every platform oauth_connections may hold a token for (0015 + 0042). */
export type TokenPlatform = OAuthPlatform | ConnectPlatform;

/**
 * YouTube Analytics / Instagram Graph API OAuth tokens (migration 0015). No
 * RLS policy for `authenticated` at all -- server-only, like PromoCode.
 */
type OAuthConnection = {
  id: string;
  creator_id: string;
  platform: TokenPlatform;
  access_token: string;
  refresh_token: string | null;
  expires_at: string;
  external_account_id: string | null;
  scope: string | null;
  created_at: string | null;
  updated_at: string | null;
};

/** Columns with a database default (or that are nullable) are optional on insert. */
/** Dated platform-stats measurement for growth (0025). Server-written only. */
export type MediaKitSnapshot = {
  id: number;
  media_kit_id: string;
  creator_id: string;
  platform: Platform;
  source: "youtube_data_api" | "instagram_graph_api" | "twitch_helix_api" | "kick_public_api" | "tiktok_display_api" | "facebook_graph_api";
  captured_on: string;
  captured_at: string;
  subscriber_count: number | null;
  channel_view_count: number | null;
  media_count: number | null;
};


/* ---- Collaboration lifecycle (migration 0026). Server-written only. ---- */
export type BriefStatus = "draft" | "published" | "archived";
export type InvitationStatus = "pending" | "changes_requested" | "accepted" | "declined" | "withdrawn";
export type CollaborationStatus = "negotiating" | "active" | "completed" | "cancelled";
export type DeliverableStatus = "pending" | "submitted" | "revision_requested" | "approved";

export type Brief = {
  id: string;
  company_id: string;
  title: string;
  description: string;
  sponsorship_type: SponsorshipType | null;
  platforms: string[];
  target_countries: string[];
  categories: string[];
  deliverables_summary: string | null;
  budget_min_usd: number | null;
  budget_max_usd: number | null;
  start_date: string | null;
  due_date: string | null;
  status: BriefStatus;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  /** 0038: idempotency key of the creating request; null before 0038 and for older rows. */
  request_key?: string | null;
};

export type Invitation = {
  id: string;
  brief_id: string;
  company_id: string;
  creator_id: string;
  message: string;
  proposed_amount_usd: number | null;
  status: InvitationStatus;
  response_note: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Collaboration = {
  id: string;
  invitation_id: string;
  brief_id: string;
  company_id: string;
  creator_id: string;
  deal_chat_id: string | null;
  status: CollaborationStatus;
  proposed_amount_usd: number | null;
  proposed_terms: string | null;
  proposed_by: string | null;
  company_confirmed_at: string | null;
  creator_confirmed_at: string | null;
  agreed_amount_usd: number | null;
  agreed_terms: string | null;
  agreed_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
  /** 0062: the deal's money steps (deal contract of 2026-12-26). */
  fee_company_bps: number;
  fee_creator_bps: number;
  fee_link: string | null;
  fee_paid_at: string | null;
  fee_marked_by: string | null;
  fee_outcome: "refund_due" | "refunded" | "credited" | "kept" | null;
  payout_details: string | null;
  payment_reference: string | null;
  payment_date: string | null;
  payment_amount_usd: number | null;
  payment_proof_url: string | null;
  payment_proof_at: string | null;
  payment_disputed_at: string | null;
  payment_dispute_note: string | null;
  payment_received_at: string | null;
  payment_received_deemed: boolean;
  published_url: string | null;
  published_at: string | null;
};

export type Deliverable = {
  id: string;
  collaboration_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: DeliverableStatus;
  submission_url: string | null;
  submission_note: string | null;
  submitted_at: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  approved_at: string | null;
  revision_count: number;
  /** 0062: approved because the company did not answer in 3 working days. */
  approved_deemed: boolean;
  created_at: string;
  updated_at: string;
};

export type CollaborationEvent = {
  id: number;
  invitation_id: string | null;
  collaboration_id: string | null;
  deliverable_id: string | null;
  actor_id: string | null;
  event_type: string;
  detail: Record<string, unknown>;
  created_at: string;
};

export type AccountStatus = "pending_verification" | "active" | "rejected";
export type VerificationKind = "creator_kyc" | "company_kyb" | "representative";
export type VerificationStatus = "draft" | "submitted" | "under_review" | "needs_info" | "approved" | "rejected";
export type VerificationDocType = "selfie" | "id_front" | "id_back" | "passport" | "commercial_register" | "tax_card" | "authorization_letter" | "other" | "profile_photo";
export type VerificationCase = {
  id: string;
  /** Null while the case belongs to an application with no account yet (0032). */
  profile_id: string | null;
  access_request_id: string | null;
  kind: VerificationKind;
  status: VerificationStatus;
  details: Record<string, string>;
  company_profile_id: string | null;
  method: "manual_document_review" | "provider" | null;
  provider_ref: string | null;
  info_request: string | null;
  decision_reason: string | null;
  submitted_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  /** 0061: when the applicant agreed to the identity images being collected. Server-written. */
  identity_consent_at?: string | null;
  created_at: string;
  updated_at: string;
};
export type VerificationDocument = {
  id: string;
  case_id: string;
  doc_type: VerificationDocType;
  storage_path: string;
  mime: string;
  size_bytes: number;
  capture_method: "camera" | "upload";
  uploaded_at: string;
  removed_at: string | null;
  /** 0040: marked purged under the 365-day retention rule, and when the stored file was confirmed deleted. */
  purged_at?: string | null;
  purge_confirmed_at?: string | null;
};
/** 0040: internal reviewer notes. Reviewers only (RLS); never the case's subject. */
export type VerificationNote = { id: number; case_id: string; author_id: string | null; body: string; kind: "note" | "flag_reason"; created_at: string };
export type VerificationFlagReason = "suspected_fraud" | "identity_forgery" | "impersonation";
/** 0040: enhanced-review flags. Reviewers only (RLS). */
export type VerificationFlag = { id: number; case_id: string; subject_email: string; reason: VerificationFlagReason; raised_by: string | null; raised_at: string };
/** 0041: keyed fingerprints for duplicate-identity signals. Service role only. */
export type VerificationMatchKey = { case_id: string; signal: "id_number" | "name_dob" | "phone" | "registration_number" | "tax_number"; fingerprint: string; updated_at: string };
/** 0041: audit of approvals of fraud-flagged cases. Reviewers only; written by the database. */
export type VerificationFlagApproval = { id: number; case_id: string; flag_ids: number[]; flagged_by: string[]; approved_by: string; justification_note_id: number; approved_at: string };
export type VerificationEvent = { id: number; case_id: string; actor_id: string | null; event: string; detail: Record<string, unknown>; created_at: string };

export type NotificationCategory = "invitations" | "terms" | "deliverables" | "status" | "messages";

export type AppNotification = {
  id: string;
  recipient_id: string;
  /** Null for message notifications (0030). */
  event_id: number | null;
  /** Deal room, for message notifications (0030). */
  chat_id: string | null;
  kind: string;
  category: NotificationCategory;
  brief_id: string | null;
  invitation_id: string | null;
  collaboration_id: string | null;
  actor_id: string | null;
  read_at: string | null;
  created_at: string;
};

export type NotificationPreferences = {
  profile_id: string;
  muted_categories: NotificationCategory[];
  updated_at: string;
};

export type Shortlist = { id: string; company_id: string; name: string; created_at: string; updated_at: string };
export type ShortlistEntry = { shortlist_id: string; creator_id: string; note: string | null; added_at: string };
export type PortfolioPlatform = "youtube" | "twitch" | "kick" | "instagram" | "tiktok" | "x" | "other";
export type PortfolioItem = {
  id: string;
  creator_id: string;
  title: string;
  description: string | null;
  url: string | null;
  platform: PortfolioPlatform | null;
  brand_name: string | null;
  brand_name_public: boolean;
  published_on: string | null;
  is_public: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};
export type PublicProfileSettings = {
  profile_id: string;
  show_bio: boolean;
  show_location: boolean;
  show_social_links: boolean;
  show_rate: boolean;
  show_platforms: boolean;
  show_portfolio: boolean;
  /** 0070: the full public media kit's sections. */
  show_stats: boolean;
  show_videos: boolean;
  show_audience: boolean;
  updated_at: string;
};
export type PublicPortfolioItem = Pick<PortfolioItem, "title" | "description" | "url" | "platform" | "brand_name" | "published_on">;

export type ContentKind = "idea" | "script" | "hook" | "title" | "description";
export type ContentStatus = "idea" | "drafting" | "ready" | "scheduled" | "published" | "archived";
export type ContentItem = {
  id: string;
  creator_id: string;
  kind: ContentKind;
  title: string;
  body: string | null;
  status: ContentStatus;
  platform: PortfolioPlatform | null;
  planned_for: string | null;
  tags: string[];
  collaboration_id: string | null;
  created_at: string;
  updated_at: string;
};

type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        Profile,
        Optional<
          Profile,
          | "region"
          | "subscription_plan"
          | "subscription_expires_at"
          | "inbound_alias"
          | "previous_inbound_alias"
          | "must_change_password"
          | "banned_at"
          | "banned_reason"
          | "created_at"
          | "bio"
          | "avatar_url"
          | "country"
          | "primary_language"
          | "base_rate_usd"
          | "social_links"
          | "shareable_slug"
          | "whatsapp_number"
          | "whatsapp_notifications_enabled"
        >
      >;
      media_kits: Table<
        MediaKit,
        Optional<MediaKit, Exclude<keyof MediaKit, "platform">>
      >;
      deal_chats: Table<
        DealChat,
        Optional<DealChat, Exclude<keyof DealChat, "sender_email">>
      >;
      messages: Table<
        Message,
        Optional<Message, Exclude<keyof Message, "message_text">>
      >;
      access_requests: Table<
        AccessRequest,
        Optional<
          AccessRequest,
          | "id"
          | "company_name"
          | "website"
          | "primary_platform"
          | "channel_handle"
          | "message"
          | "status"
          | "created_at"
          | "reviewed_at"
          | "reviewed_by"
          | "created_profile_id"
        >
      >;
      company_members: Table<
        CompanyMember,
        Optional<CompanyMember, "created_at" | "created_by">
      >;
      inbound_emails: Table<
        InboundEmail,
        Optional<
          InboundEmail,
          Exclude<keyof InboundEmail, "provider_message_id" | "status">
        >
      >;
      violation_logs: Table<
        ViolationLog,
        Optional<
          ViolationLog,
          Exclude<
            keyof ViolationLog,
            "profile_id" | "matched_rules" | "redacted_excerpt"
          >
        >
      >;
      media_kit_snapshots: Table<
        MediaKitSnapshot,
        Optional<
          MediaKitSnapshot,
          Exclude<keyof MediaKitSnapshot, "media_kit_id" | "creator_id" | "platform" | "source">
        >
      >;
      briefs: Table<Brief, Optional<Brief, Exclude<keyof Brief, "company_id" | "title" | "description">>>;
      invitations: Table<Invitation, Optional<Invitation, Exclude<keyof Invitation, "brief_id" | "company_id" | "creator_id" | "message">>>;
      collaborations: Table<Collaboration, Optional<Collaboration, Exclude<keyof Collaboration, "invitation_id" | "brief_id" | "company_id" | "creator_id">>>;
      deliverables: Table<Deliverable, Optional<Deliverable, Exclude<keyof Deliverable, "collaboration_id" | "title">>>;
      collaboration_events: Table<CollaborationEvent, Optional<CollaborationEvent, Exclude<keyof CollaborationEvent, "event_type">>>;
      notifications: Table<AppNotification, Optional<AppNotification, Exclude<keyof AppNotification, "recipient_id" | "kind" | "category">>>;
      shortlists: Table<Shortlist, Optional<Shortlist, Exclude<keyof Shortlist, "company_id" | "name">>>;
      shortlist_entries: Table<ShortlistEntry, Optional<ShortlistEntry, Exclude<keyof ShortlistEntry, "shortlist_id" | "creator_id">>>;
      portfolio_items: Table<PortfolioItem, Optional<PortfolioItem, Exclude<keyof PortfolioItem, "creator_id" | "title">>>;
      public_profile_settings: Table<PublicProfileSettings, Optional<PublicProfileSettings, Exclude<keyof PublicProfileSettings, "profile_id">>>;
      content_items: Table<ContentItem, Optional<ContentItem, Exclude<keyof ContentItem, "creator_id" | "kind" | "title">>>;
      verification_cases: Table<VerificationCase, Optional<VerificationCase, Exclude<keyof VerificationCase, "kind">>>;
      verification_documents: Table<VerificationDocument, Optional<VerificationDocument, "id" | "uploaded_at" | "removed_at" | "capture_method">>;
      taxonomy_terms: Table<import("../taxonomy").TaxonomyTerm & { created_at: string; updated_at: string; updated_by: string | null }, Partial<import("../taxonomy").TaxonomyTerm & { updated_by: string | null }> & { id: string; kind: import("../taxonomy").TermKind; label_en: string; label_ar: string }>;
      media_kit_videos: Table<
        { id: number; media_kit_id: string; creator_id: string; platform: "youtube"; video_id: string; title: string | null; published_at: string | null; view_count: number | null; like_count: number | null; comment_count: number | null; synced_at: string },
        { media_kit_id: string; creator_id: string; platform?: "youtube"; video_id: string; title?: string | null; published_at?: string | null; view_count?: number | null; like_count?: number | null; comment_count?: number | null; synced_at?: string }
      >;
      news_items: Table<
        { id: number; source_id: string; external_id: string; title: string; url: string; published_at: string; retrieved_at: string; tags: string[]; publisher: string | null; image_url: string | null },
        { source_id: string; external_id: string; title: string; url: string; published_at: string; retrieved_at?: string; tags?: string[]; publisher?: string | null; image_url?: string | null }
      >;
      /** 0065: a creator's chosen news niches (taxonomy ids); service role only. */
      creator_news_interests: Table<
        { user_id: string; terms: string[]; updated_at: string },
        { user_id: string; terms: string[]; updated_at?: string }
      >;
      /** 0065: headlines offered to a creator with G's script, and the answer; service role only. */
      creator_news_suggestions: Table<
        {
          id: string; user_id: string; news_item_id: number | null; headline: string; url: string; publisher: string | null;
          published_at: string | null; term: string | null; title: string; idea: string; hook: string; script: string;
          image_url: string | null; summary: string;
          status: "pending" | "accepted" | "declined"; plan_item_id: string | null; created_at: string; decided_at: string | null;
        },
        {
          user_id: string; news_item_id?: number | null; headline: string; url: string; publisher?: string | null;
          published_at?: string | null; term?: string | null; title?: string; idea?: string; hook?: string; script?: string;
          image_url?: string | null; summary?: string;
          status?: "pending" | "accepted" | "declined"; plan_item_id?: string | null; decided_at?: string | null;
        }
      >;
      company_member_scopes: Table<{ member_id: string; company_id: string; scope: string; granted_by: string | null; granted_at: string }, { member_id: string; company_id: string; scope: string; granted_by?: string | null }>;
      company_permission_events: Table<{ id: number; company_id: string; member_id: string; actor_id: string | null; scope: string; action: "grant" | "revoke" | "cleared_on_relink"; created_at: string }, never>;
      verification_reviewers: Table<{ admin_id: string; granted_by: string | null; granted_at: string }, { admin_id: string; granted_by?: string | null; granted_at?: string }>;
      verification_events: Table<VerificationEvent, Optional<VerificationEvent, Exclude<keyof VerificationEvent, "case_id" | "event">>>;
      verification_notes: Table<VerificationNote, never>;
      verification_flags: Table<VerificationFlag, never>;
      verification_match_keys: Table<VerificationMatchKey, Optional<VerificationMatchKey, "updated_at">>;
      verification_flag_approvals: Table<VerificationFlagApproval, never>;
      notification_preferences: Table<NotificationPreferences, Optional<NotificationPreferences, Exclude<keyof NotificationPreferences, "profile_id">>>;
      admin_actions: Table<
        AdminAction,
        Optional<AdminAction, Exclude<keyof AdminAction, "action">>
      >;
      promo_codes: Table<
        PromoCode,
        Optional<
          PromoCode,
          Exclude<keyof PromoCode, "code" | "duration_days" | "target_plan" | "expires_at">
        >
      >;
      oauth_connections: Table<
        OAuthConnection,
        Optional<
          OAuthConnection,
          Exclude<keyof OAuthConnection, "creator_id" | "platform" | "access_token" | "expires_at">
        >
      >;
      push_subscriptions: Table<
        { id: string; profile_id: string; endpoint: string; p256dh: string; auth: string; user_agent: string | null; created_at: string; last_used_at: string },
        { profile_id: string; endpoint: string; p256dh: string; auth: string; user_agent?: string | null; last_used_at?: string }
      >;
      /** 0049: hashed email-confirmation codes; service role only. */
      email_verification_codes: Table<
        { profile_id: string; email: string; code_hash: string; expires_at: string; attempts: number; sent_at: string },
        { profile_id: string; email: string; code_hash: string; expires_at: string; attempts?: number; sent_at?: string }
      >;
      /** 0054: hashed two-factor recovery codes; service role only. */
      mfa_recovery_codes: Table<
        { id: number; profile_id: string; code_hash: string; created_at: string; used_at: string | null },
        { profile_id: string; code_hash: string; used_at?: string | null }
      >;
      /** 0056: email invites sent ("invite to join"); service role only. */
      join_invites: Table<
        { id: number; sender_id: string | null; kind: "creator" | "company"; address_hash: string; language: "ar" | "en"; provider_id: string | null; created_at: string },
        { sender_id: string | null; kind: "creator" | "company"; address_hash: string; language: "ar" | "en"; provider_id?: string | null }
      >;
      /** 0057: every acceptance of the Terms and Privacy Policy; service role only. */
      terms_acceptances: Table<
        { id: number; profile_id: string; terms_version: string; privacy_version: string; method: "signup_email" | "signup_google" | "signup_apple" | "activation" | "prompt"; language: "ar" | "en" | null; accepted_at: string },
        { profile_id: string; terms_version: string; privacy_version: string; method: "signup_email" | "signup_google" | "signup_apple" | "activation" | "prompt"; language?: "ar" | "en" | null; accepted_at?: string }
      >;
      /** 0056: addresses that stopped invitations (keyed hash); service role only. */
      invite_opt_outs: Table<{ address_hash: string; created_at: string }, { address_hash: string }>;
      /** 0059: where a campaign's tracking links lead; service role only. */
      campaign_tracking: Table<
        { brief_id: string; destination_url: string; updated_by: string | null; updated_at: string },
        { brief_id: string; destination_url: string; updated_by?: string | null; updated_at?: string }
      >;
      /** 0059: one tracking code per creator in a campaign; service role only. */
      campaign_links: Table<
        { id: string; code: string; brief_id: string; collaboration_id: string; creator_id: string; created_at: string },
        { code: string; brief_id: string; collaboration_id: string; creator_id: string }
      >;
      /** 0059: one row per visitor (daily keyed hash) per link per day; service role only. */
      campaign_link_clicks: Table<
        { link_id: string; visitor_day: string; day: string; created_at: string },
        { link_id: string; visitor_day: string; day: string }
      >;
      /** 0059: last view count read for a posted video; service role only. */
      campaign_view_snapshots: Table<
        {
          deliverable_id: string; url: string; platform: "youtube" | "tiktok" | "twitch" | null;
          status: "ok" | "unsupported" | "not_connected" | "not_found" | "other_channel" | "unavailable";
          views: number | null; fetched_at: string;
        },
        {
          deliverable_id: string; url: string; platform: "youtube" | "tiktok" | "twitch" | null;
          status: "ok" | "unsupported" | "not_connected" | "not_found" | "other_channel" | "unavailable";
          views: number | null; fetched_at?: string;
        }
      >;
      /** 0064: creator content style profile, newest row is current; service role only. */
      creator_style_profiles: Table<
        { id: number; user_id: string; source: "claude" | "manual"; style: unknown; created_at: string },
        { user_id: string; source: "claude" | "manual"; style: unknown }
      >;
      /** 0066: text of the first ~90 s of a creator's own video (never the sound); service role only. */
      creator_voice_samples: Table<
        { id: string; user_id: string; label: string; transcript: string; seconds: number | null; language: string | null; consented_at: string; created_at: string },
        { user_id: string; label?: string; transcript: string; seconds?: number | null; language?: string | null; consented_at: string }
      >;
      /** 0066: how a creator talks, learnt from their samples; service role only. */
      creator_voice_profiles: Table<
        { user_id: string; voice: unknown; source: "learnt" | "edited"; updated_at: string },
        { user_id: string; voice: unknown; source?: "learnt" | "edited"; updated_at?: string }
      >;
      /** 0067: G room per-day views of recent videos; service role only. */
      video_daily_views: Table<
        { id: number; user_id: string; platform: "youtube" | "tiktok" | "twitch"; video_id: string; published_at: string; kind: "short" | "long" | "live" | "other" | null; day_index: number; views: number; avg_view_pct: number | null; captured_at: string },
        { user_id: string; platform: "youtube" | "tiktok" | "twitch"; video_id: string; published_at: string; kind?: "short" | "long" | "live" | "other" | null; day_index: number; views: number; avg_view_pct?: number | null; captured_at?: string }
      >;
      /** 0067: G room weekly lessons; service role only. */
      g_room_lessons: Table<
        { id: string; user_id: string; platform: "youtube" | "tiktok" | "twitch"; lesson_key: string; reason: Record<string, number>; baseline_median: number | null; tried_at: string | null; plan_item_id: string | null; created_at: string },
        { user_id: string; platform: "youtube" | "tiktok" | "twitch"; lesson_key: string; reason?: Record<string, number>; baseline_median?: number | null; tried_at?: string | null; plan_item_id?: string | null }
      >;
      /** 0063: Claude connector sign-ins (hashes only); service role only. */
      mcp_oauth_grants: Table<
        {
          id: string; user_id: string; client_id: string; client_name: string; redirect_uri: string; scope: string; resource: string;
          code_hash: string | null; code_challenge: string | null; code_expires_at: string | null; code_used_at: string | null;
          refresh_hash: string | null; previous_refresh_hash: string | null; refresh_expires_at: string | null;
          created_at: string; last_used_at: string | null; revoked_at: string | null;
        },
        {
          user_id: string; client_id: string; client_name?: string; redirect_uri: string; scope?: string; resource: string;
          code_hash?: string | null; code_challenge?: string | null; code_expires_at?: string | null; code_used_at?: string | null;
          refresh_hash?: string | null; previous_refresh_hash?: string | null; refresh_expires_at?: string | null;
          last_used_at?: string | null; revoked_at?: string | null;
        }
      >;
      /** 0047: owner-only plan items; writes via service role only. */
      content_plan_items: Table<
        {
          id: string; user_id: string; media_kit_id: string | null; plan_date: string;
          status: "idea" | "drafting" | "ready" | "published"; source: "ai" | "manual";
          title: string; idea: string; hook: string;
          scenes: { see: string; say: string; seconds: number | null }[];
          script: string; thumbnail_brief: string;
          news_refs: { title: string; source: string }[];
          created_at: string; updated_at: string;
        },
        {
          user_id: string; media_kit_id?: string | null; plan_date: string;
          status?: "idea" | "drafting" | "ready" | "published"; source?: "ai" | "manual";
          title?: string; idea?: string; hook?: string;
          scenes?: { see: string; say: string; seconds: number | null }[];
          script?: string; thumbnail_brief?: string;
          news_refs?: { title: string; source: string }[];
        }
      >;
      /** 0050: wallets and escrow; every write is a service_role function. */
      wallets: Table<
        { profile_id: string; available_cents: number; held_cents: number; updated_at: string },
        { profile_id: string }
      >;
      deal_escrows: Table<
        {
          id: string; deal_chat_id: string; company_id: string; creator_id: string;
          amount_cents: number; company_fee_cents: number; creator_fee_cents: number;
          status: "held" | "released" | "refunded"; work_started_at: string | null;
          created_at: string; resolved_at: string | null; resolved_by: string | null;
        },
        never
      >;
      withdrawal_requests: Table<
        {
          id: string; creator_id: string; amount_cents: number;
          method: "instapay" | "vodafone_cash" | "paypal" | "bank_transfer"; details: string;
          status: "pending" | "paid" | "rejected"; admin_note: string | null;
          created_at: string; resolved_at: string | null; resolved_by: string | null;
        },
        never
      >;
      wallet_entries: Table<
        {
          id: number; profile_id: string | null;
          kind: "deposit" | "escrow_hold" | "escrow_refund" | "escrow_release" | "platform_fee" | "withdrawal_request" | "withdrawal_paid" | "withdrawal_rejected";
          available_delta: number; held_delta: number; deal_chat_id: string | null; escrow_id: string | null;
          withdrawal_id: string | null; note: string | null; actor_id: string | null; created_at: string;
        },
        never
      >;
    };
    Views: Record<never, never>;
    Functions: {
      /** 0050: wallet functions, service_role only; they raise 'wallet:<code>'. */
      wallet_admin_credit: { Args: { p_admin: string; p_company: string; p_amount: number; p_note: string }; Returns: number };
      wallet_fund_deal: { Args: { p_chat: string; p_company: string; p_amount: number; p_company_bps: number; p_creator_bps: number }; Returns: string };
      wallet_start_work: { Args: { p_chat: string; p_creator: string }; Returns: undefined };
      wallet_release_deal: { Args: { p_chat: string; p_actor: string }; Returns: undefined };
      wallet_refund_deal: { Args: { p_chat: string; p_actor: string }; Returns: "refunded" | "disputed" };
      wallet_request_withdrawal: { Args: { p_creator: string; p_amount: number; p_method: string; p_details: string }; Returns: string };
      wallet_resolve_withdrawal: { Args: { p_admin: string; p_id: string; p_outcome: "paid" | "rejected"; p_note: string }; Returns: undefined };
      /** 0044: service_role only. Raises 'account:<code>' on refusal. */
      close_account: {
        Args: { p_profile: string };
        Returns: undefined;
      };
      /** SECURITY DEFINER RPC (migration 0010) — see CreatorDirectoryEntry. */
      creator_directory: {
        Args: Record<string, never>;
        Returns: CreatorDirectoryEntry[];
      };
      /** SECURITY DEFINER RPC (migration 0017) — see CreatorPublicProfile. */
      creator_public_profile: {
        Args: { p_slug: string };
        Returns: CreatorPublicProfile[];
      };
      verification_transition: {
        Args: { p_actor: string | null; p_case: string; p_action: string; p_note?: string | null; p_company?: string | null };
        Returns: string;
      };
      /* 0032 one-time tokens: service_role only. Each raises 'activation:<code>' on refusal. */
      verification_add_note: { Args: { p_actor: string; p_case: string; p_body: string }; Returns: number };
      verification_flag: { Args: { p_actor: string; p_case: string; p_reason: VerificationFlagReason; p_note: string }; Returns: number };
      verification_enhanced_review_state: { Args: { p_case: string }; Returns: { flag_count: number; flag_ids: number[]; raised_by: string[]; latest_flag_at: string | null }[] };
      verification_reapply: { Args: { p_profile: string; p_kind: VerificationKind }; Returns: string };
      verification_purge_mark: { Args: { p_doc: string }; Returns: string };
      verification_purge_confirm: { Args: { p_doc: string }; Returns: undefined };
      verification_purge_failed: { Args: { p_doc: string; p_code: string }; Returns: undefined };
      /** 0061: an identity image of a decided case, deleted right after the review. */
      verification_identity_purge_mark: { Args: { p_doc: string }; Returns: string };
      application_token_issue: { Args: { p_request: string; p_purpose: "resume" | "activation"; p_hash: string; p_ttl_seconds: number; p_actor: string | null }; Returns: string };
      application_token_lookup: { Args: { p_hash: string; p_purpose: "resume" | "activation" }; Returns: { access_request_id: string; state: "valid" | "expired" | "used" | "revoked"; expires_at: string }[] };
      activation_claim: {
        Args: { p_hash: string };
        Returns: { access_request_id: string; email: string; full_name: string; journey: "creator" | "company" | "company_representative"; company_name: string | null; website: string | null; claimed_user_id: string | null }[];
      };
      activation_checkpoint: { Args: { p_hash: string; p_user: string }; Returns: undefined };
      activation_release: { Args: { p_hash: string }; Returns: undefined };
      relay_claim: { Args: { p_message: string }; Returns: boolean };
      relay_record: { Args: { p_message: string; p_ok: boolean; p_provider_id: string | null; p_error: string | null; p_permanent: boolean }; Returns: string };
      relay_requeue: { Args: { p_message: string }; Returns: boolean };
      company_set_scope: { Args: { p_actor: string; p_member: string; p_scope: string; p_grant: boolean }; Returns: undefined };
      taxonomy_usage: { Args: { p_id: string }; Returns: number };
      taxonomy_delete: { Args: { p_id: string }; Returns: undefined };
      activation_complete: { Args: { p_hash: string; p_user: string; p_alias: string | null }; Returns: string };
      creator_public_portfolio: {
        Args: { p_slug: string };
        Returns: PublicPortfolioItem[];
      };
      /** 0070: the full public media kit as one JSON object (read with parsePublicKit). */
      creator_public_media_kit: {
        Args: { p_slug: string };
        Returns: unknown;
      };
      /* 0026 transitions: service_role only. Each raises 'collab:<code>' on refusal. */
      collab_create_invitation: { Args: { p_company: string; p_brief: string; p_creator: string; p_message: string; p_amount: number | null }; Returns: string };
      collab_withdraw_invitation: { Args: { p_company: string; p_invitation: string }; Returns: undefined };
      collab_revise_invitation: { Args: { p_company: string; p_invitation: string; p_message: string; p_amount: number | null }; Returns: undefined };
      collab_respond_invitation: { Args: { p_creator: string; p_invitation: string; p_response: string; p_note: string | null }; Returns: string | null };
      collab_propose_terms: { Args: { p_actor: string; p_collab: string; p_amount: number; p_terms: string }; Returns: undefined };
      collab_confirm_terms: { Args: { p_actor: string; p_collab: string }; Returns: string };
      collab_add_deliverable: { Args: { p_company: string; p_collab: string; p_title: string; p_description: string | null; p_due: string | null }; Returns: string };
      collab_remove_deliverable: { Args: { p_company: string; p_deliverable: string }; Returns: undefined };
      collab_submit_deliverable: { Args: { p_creator: string; p_deliverable: string; p_url: string | null; p_note: string | null }; Returns: undefined };
      collab_review_deliverable: { Args: { p_company: string; p_deliverable: string; p_decision: string; p_note: string | null }; Returns: undefined };
      collab_complete: { Args: { p_company: string; p_collab: string }; Returns: undefined };
      collab_cancel: { Args: { p_actor: string; p_collab: string; p_reason: string }; Returns: undefined };
      /** 0062: the deal's money steps. service_role only. */
      collab_fee_set_link: { Args: { p_admin: string; p_collab: string; p_link: string }; Returns: undefined };
      collab_fee_mark_paid: { Args: { p_admin: string; p_collab: string }; Returns: undefined };
      collab_fee_set_outcome: { Args: { p_admin: string; p_collab: string; p_outcome: string }; Returns: undefined };
      collab_set_payout_details: { Args: { p_creator: string; p_collab: string; p_details: string }; Returns: undefined };
      collab_mark_published: { Args: { p_creator: string; p_collab: string; p_url: string }; Returns: undefined };
      collab_submit_payment_proof: {
        Args: { p_company: string; p_collab: string; p_reference: string; p_date: string; p_amount: number; p_url: string | null };
        Returns: undefined;
      };
      collab_respond_payment: { Args: { p_creator: string; p_collab: string; p_decision: string; p_note: string | null }; Returns: undefined };
      collab_apply_deadlines: { Args: { p_collab: string }; Returns: number };
      /** service_role-only counter (migration 0019) — see lib/rate-limit.ts. */
      consume_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number };
        Returns: RateLimitConsumption[];
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
