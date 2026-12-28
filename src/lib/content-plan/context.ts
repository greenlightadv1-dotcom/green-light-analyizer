import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { isProfileFresh, parseChannelProfile } from "@/lib/ai/channel-profile";
import { parseRecentIdeas } from "@/lib/ai/content-idea";
import { NEWS_MAX_ITEMS } from "./news";
import { headlinesFor } from "@/lib/news/queries";
import { interestsFor } from "@/lib/news/interests";
import { loadStyle } from "@/lib/style/server";
import { loadVoice } from "@/lib/style/voice-server";
import type { PlanContext } from "./generate";

/**
 * Everything the model may know about one creator's channel, read with the
 * service role and scoped to the session's own profile id (the caller passes
 * it from requireRole, never from input).
 *
 * Returns null when there is no usable channel profile: the AI features then
 * refuse ("link your channel") and Manual mode carries on. Nothing here is
 * logged.
 */
export async function loadPlanContext(profileId: string): Promise<{ ctx: PlanContext; kitId: string } | null> {
  const admin = createAdminClient();
  const { data: kit } = await admin
    .from("media_kits")
    .select("id, channel_profile, channel_profile_updated_at, recent_daily_ideas")
    .eq("creator_id", profileId)
    .eq("platform", "youtube")
    .maybeSingle();
  if (!kit || !isProfileFresh(kit.channel_profile_updated_at)) return null;
  const profile = parseChannelProfile(kit.channel_profile);
  if (!profile) return null;

  const [{ data: videos }, { data: planned }, saved, voice] = await Promise.all([
    admin
      .from("media_kit_videos")
      .select("title, view_count, published_at")
      .eq("media_kit_id", kit.id)
      .order("published_at", { ascending: false })
      .limit(50),
    admin.from("content_plan_items").select("title, idea").eq("user_id", profileId).order("plan_date", { ascending: false }).limit(60),
    loadStyle(profileId),
    loadVoice(profileId),
  ]);

  const titled = (videos ?? []).filter((v) => typeof v.title === "string" && v.title);
  const recentTitles = titled.slice(0, 10).map((v) => v.title as string);
  const topTitles = [...titled]
    .filter((v) => typeof v.view_count === "number")
    .sort((a, b) => (b.view_count as number) - (a.view_count as number))
    .slice(0, 5)
    .map((v) => ({ title: v.title as string, views: v.view_count as number }));

  const existing = [
    ...parseRecentIdeas(kit.recent_daily_ideas).map((i) => i.idea),
    ...(planned ?? []).map((p) => `${p.title ?? ""}. ${p.idea ?? ""}`),
    ...recentTitles,
  ].filter(Boolean);

  // The creator's niches' stored headlines from the last week (§51), title and source only.
  const { terms } = await interestsFor(profileId);
  const news = (await headlinesFor(terms, { days: 7, limit: NEWS_MAX_ITEMS })).map((h) => ({ title: h.title, source: h.publisher }));
  return { ctx: { profile, recentTitles, topTitles, existing, news, style: saved?.style ?? null, voice: voice?.voice ?? null }, kitId: kit.id as string };
}
