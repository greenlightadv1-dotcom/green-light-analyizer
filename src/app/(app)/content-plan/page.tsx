import type { Metadata } from "next";
import { PlanCalendar } from "@/components/content-plan/PlanCalendar";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { parseMonth, monthKey, shiftMonth } from "@/lib/content/rules";
import { isProfileFresh } from "@/lib/ai/channel-profile";
import { createClient } from "@/lib/supabase/server";
import { NewsIdeaCard } from "@/components/content-plan/NewsIdeaCard";
import { newsCardState } from "@/lib/news/suggestions";

export const metadata: Metadata = { title: "Content Plan" };
// A month plan is one 50 s model call plus writes.
export const maxDuration = 60;

/** The creator's calendar, read under RLS (owner-only). */
export default async function ContentPlanPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/content-plan");
  const sp = await searchParams;
  const { year, month } = parseMonth(sp.month, new Date().toISOString().slice(0, 10));
  const next = shiftMonth(year, month, 1);
  const supabase = await createClient();
  const [{ data: items }, { data: kit }] = await Promise.all([
    supabase
      .from("content_plan_items")
      .select("id, plan_date, title, status")
      .eq("user_id", profile.id)
      .gte("plan_date", `${monthKey(year, month)}-01`)
      .lt("plan_date", `${monthKey(next.year, next.month)}-01`)
      .order("plan_date"),
    supabase.from("media_kits").select("channel_profile_updated_at").eq("creator_id", profile.id).eq("platform", "youtube").maybeSingle(),
  ]);
  const hasProfile = isProfileFresh(kit?.channel_profile_updated_at);
  const newsState = await newsCardState(profile.id, hasProfile);
  return (
    <>
      <NewsIdeaCard state={newsState} />
      <PlanCalendar items={items ?? []} year={year} month={month} hasProfile={hasProfile} />
    </>
  );
}
