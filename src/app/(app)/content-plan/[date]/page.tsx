import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrepRoom } from "@/components/content-plan/PrepRoom";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { isProfileFresh } from "@/lib/ai/channel-profile";
import { isIsoDate, type PlanItem } from "@/lib/content-plan/rules";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Idea prep room" };
// Section generation is one model call of up to 50 s.
export const maxDuration = 60;

export default async function PrepRoomPage({ params }: { params: Promise<{ date: string }> }) {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/content-plan");
  const { date } = await params;
  if (!isIsoDate(date)) notFound();
  const supabase = await createClient();
  const [{ data: items }, { data: kit }] = await Promise.all([
    supabase.from("content_plan_items").select("*").eq("user_id", profile.id).eq("plan_date", date).order("created_at"),
    supabase.from("media_kits").select("channel_profile_updated_at").eq("creator_id", profile.id).eq("platform", "youtube").maybeSingle(),
  ]);
  return <PrepRoom date={date} items={(items ?? []) as unknown as PlanItem[]} hasProfile={isProfileFresh(kit?.channel_profile_updated_at)} />;
}
