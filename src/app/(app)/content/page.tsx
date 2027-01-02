import type { Metadata } from "next";
import { ContentView } from "@/components/content/ContentView";
import { requireRole, requireToolUnlocked } from "@/lib/auth";
import { briefTitlesFor } from "@/lib/collab/queries";
import { CONTENT_KINDS, parseMonth } from "@/lib/content/rules";
import { createClient } from "@/lib/supabase/server";
import { isProfileFresh } from "@/lib/ai/channel-profile";
import { NewsIdeaCard } from "@/components/content-plan/NewsIdeaCard";
import { newsCardState } from "@/lib/news/suggestions";

export const metadata: Metadata = { title: "Content plan" };
// G's news card may write its video as the page opens (one model call).
export const maxDuration = 60;

/** A creator's private content plan, read under RLS (owner-only). */
export default async function ContentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("creator");
  requireToolUnlocked(profile, "/content");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: items }, { data: collabs }, { data: kit }] = await Promise.all([
    supabase.from("content_items").select("*").eq("creator_id", profile.id).order("updated_at", { ascending: false }).limit(500),
    supabase.from("collaborations").select("id, brief_id, status").eq("creator_id", profile.id).in("status", ["negotiating", "active"]).limit(50),
    supabase.from("media_kits").select("channel_profile_updated_at").eq("creator_id", profile.id).eq("platform", "youtube").maybeSingle(),
  ]);
  // The same "video from today's news" card as the Content Plan (CLAUDE.md §51), in place of the old headline list.
  const newsState = await newsCardState(profile.id, isProfileFresh(kit?.channel_profile_updated_at));
  const titles = await briefTitlesFor(collabs ?? []);
  const { year, month } = parseMonth(sp.month, new Date().toISOString().slice(0, 10));
  const kind = typeof sp.kind === "string" && (CONTENT_KINDS as string[]).includes(sp.kind) ? sp.kind : null;
  return (
    <>
    <NewsIdeaCard state={newsState} />
    <ContentView
      items={items ?? []}
      collaborations={(collabs ?? []).map((c) => ({ id: c.id, title: titles.get(c.brief_id) ?? c.id }))}
      view={sp.view === "calendar" ? "calendar" : "board"}
      kind={kind}
      year={year}
      month={month}
    />
    </>
  );
}
