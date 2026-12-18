import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { StatusBadge } from "@/components/deals/StatusBadge";
import { RiskBadge } from "@/components/deals/RiskBadge";
import { T } from "@/components/ui/T";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { messageHeadline } from "@/lib/notifications/preview";
import { adminDeleteRefusal } from "@/lib/deals/admin-delete";
import { deleteCreatorDeal } from "../../actions";

export const metadata: Metadata = { title: "Creator's deals" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const deleteClass =
  "h-8 rounded-chip border border-danger/30 bg-danger/10 px-3 text-xs font-medium text-danger transition hover:bg-danger/20 focus-visible:focus-ring";

/**
 * One creator's deal rooms, for an admin, with a delete button on each room
 * that slipped past the intake filters. Read with the service role after the
 * role check, because an admin is not a party to these rooms. Creators never
 * reach this page (requireRole), and deleteCreatorDeal checks again.
 */
export default async function AdminCreatorDeals({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const service = createAdminClient();
  const { data: creator } = await service.from("profiles").select("id, full_name, primary_email, role").eq("id", id).maybeSingle();
  if (!creator || creator.role !== "creator") notFound();

  const { data: rooms } = await service
    .from("deal_chats")
    .select("id, sender_email, company_id, deal_status, ai_evaluation, created_at")
    .eq("creator_id", id)
    .order("created_at", { ascending: false })
    .limit(200);
  const list = rooms ?? [];

  // The first line of each room's first stored message: for an emailed offer,
  // its (already masked) subject, so the admin can tell what the room is.
  const headlines: Record<string, string> = {};
  if (list.length) {
    const { data: messages } = await service
      .from("messages")
      .select("chat_id, message_text, created_at")
      .in("chat_id", list.map((r) => r.id))
      .order("created_at", { ascending: true })
      .limit(1000);
    for (const m of messages ?? []) {
      if (!m.chat_id || headlines[m.chat_id]) continue;
      const line = messageHeadline(m.message_text);
      if (line) headlines[m.chat_id] = line;
    }
  }

  const deletable = (r: (typeof list)[number]) => adminDeleteRefusal(r) === null;

  return (
    <>
      <Link href="/admin/users" className="mb-3 inline-block text-sm font-medium text-fg-muted transition hover:text-fg">
        ← <T k="adminAccounts.dealsBack" />
      </Link>
      <SectionHeader
        title={<T k="adminAccounts.dealsTitle" vars={{ name: creator.full_name || creator.primary_email }} />}
        description={<T k="adminAccounts.dealsDescription" />}
      />

      <GlassPanel className="overflow-hidden">
        {list.length === 0 ? (
          <p className="px-5 py-6 text-sm text-fg-muted"><T k="adminAccounts.dealsEmpty" /></p>
        ) : (
          <ul className="divide-y divide-fg/5">
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg" dir="auto">
                    {headlines[r.id] ?? r.sender_email}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-fg-muted">
                    <span dir="ltr">{r.sender_email}</span>
                    {r.created_at ? ` · ${new Date(r.created_at).toISOString().slice(0, 10)}` : ""}
                    {" · "}
                    <T k={r.company_id ? "adminAccounts.dealsInApp" : "adminAccounts.dealsEmailed"} />
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={r.deal_status} />
                  <RiskBadge risk={r.ai_evaluation} />
                </div>
                {deletable(r) ? (
                  <ConfirmActionForm
                    action={deleteCreatorDeal}
                    hidden={{ profile_id: id, chat_id: r.id }}
                    trigger={{ labelKey: "adminAccounts.dealDeleteTrigger" }}
                    triggerClassName={deleteClass}
                    titleKey="adminAccounts.dealDeleteTitle"
                    bodyKey="adminAccounts.dealDeleteBody"
                    confirmKey="adminAccounts.dealDeleteConfirm"
                    successKey="adminAccounts.dealDeleteDone"
                    tone="danger"
                    once
                    className="flex flex-wrap items-center gap-2"
                  />
                ) : (
                  <span className="text-xs text-fg-muted"><T k="adminAccounts.dealsKept" /></span>
                )}
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>
    </>
  );
}
