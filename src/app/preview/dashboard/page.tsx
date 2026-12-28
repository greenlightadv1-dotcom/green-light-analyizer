import type { Metadata } from "next";
import { DashboardView } from "@/components/views/DashboardView";
import { mockChats, mockKits, mockProfile } from "@/lib/preview/mock";
import { previewPlanItems } from "@/lib/preview/content-plan-mock";
import { weekDays } from "@/lib/ui/week-plan";

export const metadata: Metadata = { title: "Dashboard · Preview" };
export const dynamic = "force-dynamic";

export default function PreviewDashboard() {
  // The invented plan items, moved onto this week's days so the card shows them.
  const today = new Date().toISOString().slice(0, 10);
  const days = weekDays(today);
  const items = previewPlanItems.map((p, i) => ({ plan_date: days[[1, 3, 3, 4][i] ?? 5], title: p.title, status: p.status }));
  return (
    <DashboardView
      profile={mockProfile}
      chats={mockChats}
      kits={mockKits}
      week={{ today, items }}
      basePath="/preview"
      reminders={[
        { kind: "reply_waiting", href: `/inbox/${mockChats[0]?.id ?? ""}`, label: mockChats[0]?.sender_email ?? "", dueAt: null, since: new Date(Date.parse(`${today}T08:00:00Z`) - 3 * 86_400_000).toISOString(), overdue: false },
        { kind: "draft_due", href: "/collaborations", label: "Unboxing video", dueAt: new Date(Date.parse(`${today}T21:59:59Z`) + 86_400_000).toISOString(), since: null, overdue: false },
      ]}
    />
  );
}
