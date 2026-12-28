import type { Metadata } from "next";
import { AdminDashboardView } from "@/components/views/AdminDashboardView";
import { CompanyDashboardView } from "@/components/views/CompanyDashboardView";
import { DashboardView } from "@/components/views/DashboardView";
import { requireProfile } from "@/lib/auth";
import { listDealChats } from "@/lib/deals/queries";
import { listMediaKits } from "@/lib/media-kit/queries";
import { createClient } from "@/lib/supabase/server";
import { weekDays } from "@/lib/ui/week-plan";
import { loadReminders } from "@/lib/reminders/server";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const profile = await requireProfile();

  // A company has no inbound alias and no media kit of its own (§3) — the
  // creator dashboard's cards would either be empty or nonsensical for one,
  // so it gets its own view rather than a version of this one with things
  // hidden.
  if (profile.role === "company") {
    const [chats, reminders] = await Promise.all([listDealChats(), loadReminders(await createClient(), profile.id)]);
    return <CompanyDashboardView profile={profile} chats={chats} reminders={reminders} />;
  }

  // An admin has no alias, media kit or deals of their own: the admin home
  // links to the pages where admin work happens instead.
  if (profile.role === "admin") return <AdminDashboardView />;

  // This week's Content Plan items, Saturday to Friday, read under RLS
  // (owner-only), for the "This week's plan" card.
  const today = new Date().toISOString().slice(0, 10);
  const days = weekDays(today);
  const supabase = await createClient();
  const [chats, kits, plan, reminders] = await Promise.all([
    listDealChats(),
    listMediaKits(profile.id),
    supabase
      .from("content_plan_items")
      .select("plan_date, title, status")
      .eq("user_id", profile.id)
      .gte("plan_date", days[0])
      .lte("plan_date", days[6])
      .order("plan_date"),
    // "Waiting for you" (v0.1.2): offers to answer and deal dates coming up.
    loadReminders(supabase, profile.id),
  ]);

  return <DashboardView profile={profile} chats={chats} kits={kits} week={{ today, items: plan.data ?? [] }} reminders={reminders} />;
}
