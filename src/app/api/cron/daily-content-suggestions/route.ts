import { NextResponse, type NextRequest } from "next/server";
import { isSubscriptionActive } from "@/lib/subscription";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateDailyIdea, parseRecentIdeas, withSentIdea } from "@/lib/ai/content-idea";
import { loadStyle } from "@/lib/style/server";
import { loadVoice } from "@/lib/style/voice-server";
import { isProfileDue, isProfileFresh, parseChannelProfile, type ChannelProfile } from "@/lib/ai/channel-profile";
import { buildAndStoreChannelProfile } from "@/lib/media-kit/channel-profile-sync";
import { getValidAccessToken } from "@/lib/oauth/youtube";
import { pushToProfile } from "@/lib/push/notify";
import { dailySuggestionCopy } from "@/lib/push/copy";

/**
 * Daily content-idea push (§25 follow-up, the third of the three notifications).
 *
 * The idea is built for the creator's OWN YouTube channel: the stored channel
 * profile (0046), their latest titles and the ideas already sent, then checked
 * by a second model call. A creator is skipped, with the reason logged, unless
 * ALL of these hold: a push subscription, a YouTube connection, a token Google
 * still accepts, and a usable channel profile. There is no generic fallback: an
 * idea that cannot be produced and verified is not sent.
 *
 * The profile is rebuilt here when it is over a week old (the weekly refresh);
 * it is also built when the creator connects YouTube (OAuth callback).
 *
 * Creators are served in order of their last idea, oldest first, so a run that
 * ends early on its time budget starts with the ones skipped today.
 *
 * Called by Vercel Cron (vercel.json) with `Authorization: Bearer
 * $CRON_SECRET`; refuses every request when CRON_SECRET is unset. Excluded from
 * the session proxy like the other cron routes.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_CREATORS = 200;
const OVERALL_BUDGET_MS = 50_000;
/** One creator's whole attempt: token check, optional profile build, up to 6 model calls. */
const PER_CREATOR_MS = 18_000;
/** Not worth starting a creator with less than this left. */
const MIN_START_MS = 6_000;
/** A second fire the same day (a manual re-run) does not send a second idea. */
const MIN_GAP_MS = 20 * 3_600_000;

type SkipReason =
  | "no_connection"
  | "token_invalid"
  | "no_kit"
  | "no_profile"
  | "already_sent"
  | "ai_unavailable"
  | "validation_failed"
  | "budget";

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const started = Date.now();
  const admin = createAdminClient();
  const skipped: Partial<Record<SkipReason, number>> = {};
  const skip = (creatorId: string, reason: SkipReason, extra: Record<string, unknown> = {}) => {
    skipped[reason] = (skipped[reason] ?? 0) + 1;
    log.info("cron.daily_suggestion_skipped", { creator_id: creatorId, reason, ...extra });
  };

  // Who to notify: distinct profiles with at least one push subscription.
  const { data: subs } = await admin.from("push_subscriptions").select("profile_id");
  const ids = [...new Set((subs ?? []).map((s) => s.profile_id as string))];
  if (ids.length === 0) return NextResponse.json({ processed: 0, pushed: 0, skipped });

  const { data: profs } = await admin.from("profiles").select("id, role, account_status, subscription_expires_at").in("id", ids);
  // The daily idea belongs to the content tools, which need the subscription
  // (2027-01-02, lib/billing/free-tier.ts): no AI call for a locked creator.
  const creatorIds = (profs ?? [])
    .filter((p) => p.role === "creator" && (p.account_status ?? "active") === "active" && isSubscriptionActive(p.subscription_expires_at))
    .map((p) => p.id as string);
  if (creatorIds.length === 0) return NextResponse.json({ processed: 0, pushed: 0, skipped });

  const { data: connections } = await admin
    .from("oauth_connections")
    .select("creator_id")
    .eq("platform", "youtube")
    .in("creator_id", creatorIds);
  const connected = new Set((connections ?? []).map((c) => c.creator_id as string));

  // 42703 / PGRST204 (0046 not applied) leaves `kits` empty, so every creator
  // is skipped as no_kit: nothing is sent until the columns exist.
  const { data: kits, error: kitsError } = await admin
    .from("media_kits")
    .select("id, creator_id, channel_profile, channel_profile_updated_at, recent_daily_ideas")
    .eq("platform", "youtube")
    .in("creator_id", creatorIds);
  if (kitsError) {
    if (kitsError.code === "42703" || kitsError.code === "PGRST204") {
      // Looks like "every creator has no kit" unless said out loud.
      log.warnOnce("cron.daily_suggestions_migration_missing", { migration: "0046_channel_profile" });
    } else {
      log.error("cron.daily_suggestions_kits_failed", { code: kitsError.code });
    }
  }
  const kitByCreator = new Map((kits ?? []).map((k) => [k.creator_id as string, k]));

  const lastSent = (id: string) => {
    const first = parseRecentIdeas(kitByCreator.get(id)?.recent_daily_ideas)[0];
    return first ? Date.parse(first.sent_at) : 0;
  };
  const queue = [...creatorIds].sort((a, b) => lastSent(a) - lastSent(b)).slice(0, MAX_CREATORS);

  let pushed = 0;
  for (const [index, creatorId] of queue.entries()) {
    if (OVERALL_BUDGET_MS - (Date.now() - started) < MIN_START_MS) {
      for (const rest of queue.slice(index)) skip(rest, "budget");
      break;
    }
    const deadlineAt = Math.min(Date.now() + PER_CREATOR_MS, started + OVERALL_BUDGET_MS);

    if (!connected.has(creatorId)) {
      skip(creatorId, "no_connection");
      continue;
    }
    const kit = kitByCreator.get(creatorId);
    if (!kit) {
      skip(creatorId, "no_kit");
      continue;
    }
    const recentIdeas = parseRecentIdeas(kit.recent_daily_ideas);
    if (recentIdeas[0] && Date.now() - Date.parse(recentIdeas[0].sent_at) < MIN_GAP_MS) {
      skip(creatorId, "already_sent");
      continue;
    }

    // A token Google still accepts. A revoked grant is purged inside this call.
    if (!(await getValidAccessToken(creatorId))) {
      skip(creatorId, "token_invalid");
      continue;
    }

    // The weekly refresh, and the first build for a creator who connected
    // before profiles existed. An existing profile under 30 days old is still
    // used if the rebuild fails.
    let profile: ChannelProfile | null = isProfileFresh(kit.channel_profile_updated_at) ? parseChannelProfile(kit.channel_profile) : null;
    if (!profile || isProfileDue(kit.channel_profile_updated_at)) {
      const built = await buildAndStoreChannelProfile(creatorId, { force: true, deadlineAt });
      if (built === "built") {
        const { data: fresh } = await admin.from("media_kits").select("channel_profile").eq("id", kit.id).maybeSingle();
        profile = parseChannelProfile(fresh?.channel_profile) ?? profile;
      }
    }
    if (!profile) {
      skip(creatorId, "no_profile");
      continue;
    }

    const { data: videos } = await admin
      .from("media_kit_videos")
      .select("title, view_count, published_at")
      .eq("media_kit_id", kit.id)
      .order("published_at", { ascending: false })
      .limit(50);
    const titled = (videos ?? []).filter((v) => typeof v.title === "string" && v.title);
    const recentTitles = titled.slice(0, 10).map((v) => v.title as string);
    const topTitles = [...titled]
      .filter((v) => typeof v.view_count === "number")
      .sort((a, b) => (b.view_count as number) - (a.view_count as number))
      .slice(0, 5)
      .map((v) => ({ title: v.title as string, views: v.view_count as number }));

    const [savedStyle, savedVoice] = await Promise.all([loadStyle(creatorId), loadVoice(creatorId)]);
    const style = savedStyle?.style ?? null;
    const outcome = await generateDailyIdea({ profile, recentTitles, topTitles, recentIdeas, style, voice: savedVoice?.voice ?? null }, { deadlineAt });
    if (!outcome.ok) {
      skip(creatorId, outcome.reason, { attempts: outcome.attempts });
      continue;
    }

    // Recorded before the push so a retry of this run can never send it twice.
    const { error: saveError } = await admin
      .from("media_kits")
      .update({ recent_daily_ideas: withSentIdea(recentIdeas, outcome.idea) })
      .eq("id", kit.id);
    if (saveError) log.error("cron.daily_suggestion_record_failed", { creator_id: creatorId, code: saveError.code });

    await pushToProfile(creatorId, (lang) => ({
      ...dailySuggestionCopy(lang, outcome.idea),
      url: "/content",
      tag: "daily-suggestion",
    }));
    pushed++;
  }

  log.info("cron.daily_suggestions", { processed: queue.length, pushed, skipped });
  return NextResponse.json({ processed: queue.length, pushed, skipped });
}
