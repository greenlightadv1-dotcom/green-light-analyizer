import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { FREE_EMAIL_OFFERS_PER_DAY, FREE_MANUAL_ANALYSES_PER_DAY } from "@/lib/billing/free-tier";

/**
 * Rate limiting for the actions that cost money per click.
 *
 * Every action below spends at least one NVIDIA call when a user presses a
 * button, and the Manual Analyzer additionally spends a WHOIS lookup and a
 * Safe Browsing call. None of them had any ceiling.
 *
 * These are abuse and cost guards that apply the same to every account. The
 * Pricing page calls them fair-use limits and never "unlimited". The two
 * exceptions are the free-tier daily limits (ai_analyze_offer_free,
 * inbound_offer_free; owner decision 2027-01-02), counted only for a creator
 * without an active subscription.
 *
 * The counter lives in Postgres (migration 0019) because the app is
 * serverless: a module-level Map is per-instance and per-cold-start, so on
 * Vercel it would let through roughly as many requests as there are warm
 * instances, while looking like it worked in local development.
 */

export type RateLimitAction =
  | "ai_analyze_offer"
  | "ai_offer_preview"
  | "offer_send"
  | "analyzer_create_deal"
  | "message_send"
  | "analyzer_first_email"
  | "analyzer_first_email_lock"
  | "promo_redeem"
  | "platform_sync"
  | "ai_reply_draft"
  | "ai_detect_niche"
  | "ai_audience_comments"
  | "ai_company_intel"
  | "g_chat"
  | "g_applicant"
  | "access_request"
  | "upload"
  | "collab_write"
  | "shortlist_write"
  | "portfolio_write"
  | "content_write"
  | "verification_write"
  | "email_code_send"
  | "push_subscribe"
  | "inbound_role_mail"
  | "inbound_role_mail_global"
  | "inbound_new_sender"
  | "inbound_offer_free"
  | "ai_analyze_offer_free"
  | "inbound_new_sender_global"
  | "email_code_check"
  | "application_write"
  | "activation"
  | "password_reset"
  | "password_reset_client"
  | "team_write"
  | "account_close"
  | "admin_account_write"
  | "content_plan_month"
  | "mfa_verify"
  | "content_plan_section"
  | "content_plan_write"
  | "wallet_write"
  | "join_invite"
  | "mcp_call"
  | "style_write"
  | "g_room_refresh"
  | "g_room_write"
  | "voice_transcribe"
  | "voice_learn"
  | "news_script"
  | "news_write";

type Rule = { limit: number; windowSeconds: number; label: "minute" | "hour" | "day" };

const HOUR = 3600;
const DAY = 86_400;

/**
 * Two windows per action: an hourly rule that stops a burst, and a daily one
 * that stops a slow drip from adding up to the same bill. The hourly limits
 * are set well above what the interaction actually looks like — analysing a
 * dozen offers in an hour is already an unusual day for one creator — so a
 * real user should never meet them.
 */
const RULES: Record<RateLimitAction, Rule[]> = {
  ai_analyze_offer: [
    { limit: 12, windowSeconds: HOUR, label: "hour" },
    { limit: 50, windowSeconds: DAY, label: "day" },
  ],
  // Free tier: offers a creator without a subscription can analyse by hand in a
  // day, counted on top of ai_analyze_offer (which every account meets).
  ai_analyze_offer_free: [{ limit: FREE_MANUAL_ANALYSES_PER_DAY, windowSeconds: DAY, label: "day" }],
  ai_offer_preview: [
    { limit: 20, windowSeconds: HOUR, label: "hour" },
    { limit: 100, windowSeconds: DAY, label: "day" },
  ],
  // Not an AI cost: every send opens a room in a creator's inbox and can
  // fire a WhatsApp alert to their phone, so this caps what one company can
  // push at creators, not what it can spend.
  offer_send: [
    { limit: 10, windowSeconds: HOUR, label: "hour" },
    { limit: 40, windowSeconds: DAY, label: "day" },
  ],
  // Same reasoning as offer_send: each room runs a WHOIS + Safe Browsing check
  // and can fire a WhatsApp alert (D3).
  analyzer_create_deal: [
    { limit: 10, windowSeconds: HOUR, label: "hour" },
    { limit: 40, windowSeconds: DAY, label: "day" },
  ],
  // Not an AI cost: each message can be relayed as a platform email (Resend
  // free tier: 3,000/month) and lands in the other party's thread.
  message_send: [
    { limit: 60, windowSeconds: HOUR, label: "hour" },
    { limit: 300, windowSeconds: DAY, label: "day" },
  ],
  // First email to an address the creator typed in the Manual Analyzer: it goes
  // from the platform's own domain to someone who may never have written.
  analyzer_first_email: [{ limit: 5, windowSeconds: DAY, label: "day" }],
  // Not a quota: serialises the check-then-send above for one creator.
  analyzer_first_email_lock: [{ limit: 1, windowSeconds: 20, label: "minute" }],
  // Codes are unguessable, but redemption should still not be free to spray.
  promo_redeem: [
    { limit: 10, windowSeconds: HOUR, label: "hour" },
    { limit: 30, windowSeconds: DAY, label: "day" },
  ],
  // YouTube/Instagram syncs: no AI cost, but each spends the project's shared
  // platform API quota (YouTube Data API: ~3 units of 10,000/day per sync), so
  // one account must not be able to exhaust it for every creator. Shared by
  // the stats and verified-geography syncs.
  platform_sync: [
    { limit: 20, windowSeconds: HOUR, label: "hour" },
    { limit: 60, windowSeconds: DAY, label: "day" },
  ],
  ai_reply_draft: [
    { limit: 20, windowSeconds: HOUR, label: "hour" },
    { limit: 100, windowSeconds: DAY, label: "day" },
  ],
  ai_detect_niche: [
    { limit: 10, windowSeconds: HOUR, label: "hour" },
    { limit: 30, windowSeconds: DAY, label: "day" },
  ],
  // "What your audience says": up to six Instagram reads and one AI call each.
  ai_audience_comments: [
    { limit: 5, windowSeconds: HOUR, label: "hour" },
    { limit: 15, windowSeconds: DAY, label: "day" },
  ],
  // Tighter than the reply drafter: a company profile is cached on the deal
  // row, so the honest usage pattern is once per deal and occasionally a
  // re-run, not a button somebody leans on.
  ai_company_intel: [
    { limit: 10, windowSeconds: HOUR, label: "hour" },
    { limit: 40, windowSeconds: DAY, label: "day" },
  ],
  // G: each question can spend one NVIDIA call. A conversation is many short
  // turns, so the hourly ceiling sits above a long working session; the daily
  // one bounds what one account can add to the bill.
  g_chat: [
    { limit: 60, windowSeconds: HOUR, label: "hour" },
    { limit: 300, windowSeconds: DAY, label: "day" },
  ],
  // G for applicants and accounts awaiting verification (Phase 1E), keyed by
  // the application or account id. Lower than g_chat: the questions are about
  // one application, and the caller may not have an account yet.
  g_applicant: [
    { limit: 20, windowSeconds: HOUR, label: "hour" },
    { limit: 60, windowSeconds: DAY, label: "day" },
  ],
  // Two-factor codes (sign-in check, turning it on or off), keyed by account:
  // a 6-digit code must not be guessable by brute force. Supabase Auth limits
  // these too; this keeps the app's own answer fast and fail-closed.
  mfa_verify: [
    { limit: 10, windowSeconds: HOUR, label: "hour" },
    { limit: 40, windowSeconds: DAY, label: "day" },
  ],
  // Public Get Started form, keyed by a hash of the client address: each
  // submission is a service-role write and lands in an admin's queue.
  access_request: [
    { limit: 3, windowSeconds: HOUR, label: "hour" },
    { limit: 10, windowSeconds: DAY, label: "day" },
  ],
  // Avatar and document uploads: storage writes, bounded per account.
  upload: [
    { limit: 20, windowSeconds: HOUR, label: "hour" },
    { limit: 60, windowSeconds: DAY, label: "day" },
  ],
  // Briefs, invitations, terms and deliverables (0026): every write can
  // notify the other party, so one account cannot flood another.
  collab_write: [
    { limit: 60, windowSeconds: HOUR, label: "hour" },
    { limit: 300, windowSeconds: DAY, label: "day" },
  ],
  // Shortlists (0028): private to the company; a generous cap on churn.
  shortlist_write: [
    { limit: 120, windowSeconds: HOUR, label: "hour" },
    { limit: 600, windowSeconds: DAY, label: "day" },
  ],
  // Verification drafts and submissions (0032).
  // 0049: emailing a code costs a Resend send, and the check guards a 6-digit space.
  // Unauthenticated inbound mail (webhook): per sender, per creator, platform-wide.
  inbound_role_mail: [
    { limit: 3, windowSeconds: HOUR, label: "hour" },
    { limit: 10, windowSeconds: DAY, label: "day" },
  ],
  inbound_role_mail_global: [
    { limit: 60, windowSeconds: HOUR, label: "hour" },
    { limit: 300, windowSeconds: DAY, label: "day" },
  ],
  inbound_new_sender: [
    { limit: 30, windowSeconds: HOUR, label: "hour" },
    { limit: 150, windowSeconds: DAY, label: "day" },
  ],
  // Free tier (2027-01-02, lib/billing/free-tier.ts): new emailed offers a
  // creator without a subscription gets analysed in a day. A plan quota, not an
  // abuse guard: subscribed creators are never counted against it.
  inbound_offer_free: [{ limit: FREE_EMAIL_OFFERS_PER_DAY, windowSeconds: DAY, label: "day" }],
  inbound_new_sender_global: [
    { limit: 600, windowSeconds: HOUR, label: "hour" },
    { limit: 4000, windowSeconds: DAY, label: "day" },
  ],
  push_subscribe: [
    { limit: 20, windowSeconds: HOUR, label: "hour" },
    { limit: 60, windowSeconds: DAY, label: "day" },
  ],
  email_code_send: [
    { limit: 5, windowSeconds: HOUR, label: "hour" },
    { limit: 10, windowSeconds: DAY, label: "day" },
  ],
  email_code_check: [
    { limit: 15, windowSeconds: HOUR, label: "hour" },
    { limit: 40, windowSeconds: DAY, label: "day" },
  ],
  verification_write: [
    { limit: 40, windowSeconds: HOUR, label: "hour" },
    { limit: 120, windowSeconds: DAY, label: "day" },
  ],
  // Pre-account applications (0032), keyed by application id: drafts,
  // submissions and new-link requests.
  application_write: [
    { limit: 40, windowSeconds: HOUR, label: "hour" },
    { limit: 120, windowSeconds: DAY, label: "day" },
  ],
  // Opening an emailed link and activating an account, keyed by a hash of the
  // client address: guessing is already infeasible (256-bit tokens), this
  // bounds password attempts and lookup volume.
  activation: [
    { limit: 20, windowSeconds: HOUR, label: "hour" },
    { limit: 60, windowSeconds: DAY, label: "day" },
  ],
  // "Forgot password" requests. password_reset is keyed by a hash of the
  // submitted email (so one victim's inbox cannot be flooded) and
  // password_reset_client by a hash of the client address (so one client
  // cannot sweep many addresses). Both keys exist whether or not the email has
  // an account, so hitting either limit reveals nothing.
  password_reset: [
    { limit: 5, windowSeconds: HOUR, label: "hour" },
    { limit: 20, windowSeconds: DAY, label: "day" },
  ],
  password_reset_client: [
    { limit: 30, windowSeconds: HOUR, label: "hour" },
    { limit: 100, windowSeconds: DAY, label: "day" },
  ],
  // Closing one's own account (0044): each attempt checks a password.
  account_close: [
    { limit: 5, windowSeconds: HOUR, label: "hour" },
    { limit: 10, windowSeconds: DAY, label: "day" },
  ],
  // Admin: reset another account's password / close another account.
  admin_account_write: [
    { limit: 30, windowSeconds: HOUR, label: "hour" },
    { limit: 100, windowSeconds: DAY, label: "day" },
  ],
  // Representative scopes and company edits by a representative (0034).
  team_write: [
    { limit: 60, windowSeconds: HOUR, label: "hour" },
    { limit: 300, windowSeconds: DAY, label: "day" },
  ],
  // Content plans (0029): private drafts, autosave-free, so a modest cap.
  content_write: [
    { limit: 200, windowSeconds: HOUR, label: "hour" },
    { limit: 1000, windowSeconds: DAY, label: "day" },
  ],
  // Content Plan (0047). The AI calls are bounded per user per day (3 month
  // plans, 30 section generations) and per minute; saving is autosave, so its
  // minute window is wide. A global daily circuit breaker sits on top of these
  // (consumeGlobalBudget).
  content_plan_month: [
    { limit: 2, windowSeconds: 60, label: "minute" },
    { limit: 3, windowSeconds: DAY, label: "day" },
  ],
  content_plan_section: [
    { limit: 8, windowSeconds: 60, label: "minute" },
    { limit: 30, windowSeconds: DAY, label: "day" },
  ],
  content_plan_write: [
    { limit: 120, windowSeconds: 60, label: "minute" },
    { limit: 5000, windowSeconds: DAY, label: "day" },
  ],
  // Money moves (0050): funding, releasing, refunding, withdrawing. The ceiling
  // is far above a real person's pace; it exists to stop a script, since each
  // call takes row locks on the wallets involved.
  wallet_write: [
    { limit: 30, windowSeconds: HOUR, label: "hour" },
    { limit: 120, windowSeconds: DAY, label: "day" },
  ],
  // "Invite to join" emails (0056): each one goes from the platform's own
  // address to someone who never asked for it, so the ceiling is a handful of
  // personal invitations, not a mailing. One invite per address every 30 days
  // is checked separately, against join_invites.
  join_invite: [
    { limit: 10, windowSeconds: HOUR, label: "hour" },
    { limit: 30, windowSeconds: DAY, label: "day" },
  ],
  // Portfolio and public-profile visibility (0028).
  // Claude connector (§46): every tool call. No AI cost; this stops a
  // runaway loop from hammering the database and the platforms' APIs.
  mcp_call: [
    { limit: 300, windowSeconds: HOUR, label: "hour" },
    { limit: 2000, windowSeconds: DAY, label: "day" },
  ],
  // Saving the creator style profile (§47), from the site or through Claude.
  style_write: [
    { limit: 30, windowSeconds: HOUR, label: "hour" },
    { limit: 100, windowSeconds: DAY, label: "day" },
  ],
  // Voice from the creator's own videos (§52): each sample is one Groq Whisper
  // call (a free tier of 100 a day for the whole site, also capped globally),
  // and learning is one model call over the samples.
  voice_transcribe: [
    { limit: 6, windowSeconds: HOUR, label: "hour" },
    { limit: 12, windowSeconds: DAY, label: "day" },
  ],
  voice_learn: [
    { limit: 3, windowSeconds: HOUR, label: "hour" },
    { limit: 6, windowSeconds: DAY, label: "day" },
  ],
  // G's "video from today's news" (§51): one model call writes a script from a
  // headline. A creator normally gets one a day; this leaves room for a few
  // retries after "not interested". The Content Plan's global breaker sits on top.
  news_script: [
    { limit: 2, windowSeconds: 60, label: "minute" },
    { limit: 4, windowSeconds: DAY, label: "day" },
  ],
  // Answering a suggestion and choosing news niches in Settings (§51).
  news_write: [
    { limit: 30, windowSeconds: HOUR, label: "hour" },
    { limit: 200, windowSeconds: DAY, label: "day" },
  ],
  // G room (§54): reading the creator's own video numbers from YouTube,
  // TikTok and Twitch when the cached ones are stale. No AI cost; this keeps a
  // reload loop off the platforms' APIs.
  g_room_refresh: [
    { limit: 20, windowSeconds: HOUR, label: "hour" },
    { limit: 120, windowSeconds: DAY, label: "day" },
  ],
  // G room: trying a lesson in the Content Plan.
  g_room_write: [
    { limit: 30, windowSeconds: HOUR, label: "hour" },
    { limit: 100, windowSeconds: DAY, label: "day" },
  ],
  portfolio_write: [
    { limit: 60, windowSeconds: HOUR, label: "hour" },
    { limit: 300, windowSeconds: DAY, label: "day" },
  ],
};

export type RateLimitResult =
  | { allowed: true }
  | {
      allowed: false;
      retryAfterSeconds: number;
      message: string;
      /** Which window refused, so a caller can word it in the user's language. */
      window: "minute" | "hour" | "day";
    };

/** "in about 20 minutes" beats "retry_after_seconds: 1187" for someone reading an error. */
function humanizeWait(seconds: number): string {
  if (seconds <= 60) return "in under a minute";
  if (seconds < HOUR) return `in about ${Math.ceil(seconds / 60)} minutes`;
  const hours = Math.round(seconds / HOUR);
  return hours <= 1 ? "in about an hour" : `in about ${hours} hours`;
}

/**
 * Consume one unit for `action` on behalf of `subjectId` (a profile id).
 *
 * Fails **closed**: if the counter cannot be read, the action is refused. The
 * usual argument for failing open — don't let the guard take down the feature —
 * does not apply here, because the only store that can fail is the same
 * Postgres every one of these actions needs anyway. A request that cannot
 * reach it was never going to succeed; failing open would just mean the one
 * request that skips the limiter is the one arriving during an outage.
 *
 * Note that when an action has several rules and a later one rejects, the
 * earlier ones have already counted the attempt. That over-counts a rejected
 * request slightly, in the direction of being stricter, which is the safe
 * direction for a cost guard.
 */
export async function consumeRateLimit(
  action: RateLimitAction,
  subjectId: string,
): Promise<RateLimitResult> {
  const admin = createAdminClient();

  for (const rule of RULES[action]) {
    const key = `${action}:${rule.windowSeconds}:${subjectId}`;

    const { data, error } = await admin.rpc("consume_rate_limit", {
      p_key: key,
      p_limit: rule.limit,
      p_window_seconds: rule.windowSeconds,
    });

    const row = data?.[0];

    if (error || !row) {
      log.error("rate_limit.consume_failed", {
        action,
        subject_id: subjectId,
        error: error ?? { message: "no row returned" },
      });
      return {
        allowed: false,
        retryAfterSeconds: 60,
        message: "We couldn't verify your usage limit just now. Try again in a moment.",
        window: "minute",
      };
    }

    if (!row.allowed) {
      return {
        allowed: false,
        retryAfterSeconds: row.retry_after_seconds,
        message: `You've used this ${rule.limit} times this ${rule.label}. Try again ${humanizeWait(row.retry_after_seconds)}.`,
        window: rule.label as "minute" | "hour" | "day",
      };
    }
  }

  return { allowed: true };
}

/**
 * A circuit breaker shared by EVERY account: at most `limit` units a day across
 * the whole product, for a feature whose total cost has to be bounded no matter
 * how many accounts press the button. Same atomic counter and the same
 * fail-closed rule as consumeRateLimit: if it cannot be read, the answer is no.
 */
export async function consumeGlobalBudget(name: string, limit: number): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("consume_rate_limit", {
    p_key: `${name}:${DAY}:global`,
    p_limit: limit,
    p_window_seconds: DAY,
  });
  const row = data?.[0];
  if (error || !row) {
    log.error("rate_limit.global_failed", { name, error: error ?? { message: "no row returned" } });
    return false;
  }
  return row.allowed === true;
}
