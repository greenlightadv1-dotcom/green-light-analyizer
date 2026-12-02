import type { Metadata } from "next";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushConfigured } from "@/lib/push/send";
import { sendBroadcast } from "./actions";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: "Announcements" };
export const dynamic = "force-dynamic";

const FIELD = "w-full rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm text-fg";

/** Admin-only: send a manual push notification to creators, companies or both. */
export default async function AdminBroadcastPage() {
  await requireRole("admin");
  const admin = createAdminClient();
  const { data: subs } = await admin.from("push_subscriptions").select("profile_id");
  const devices = subs?.length ?? 0;
  const people = new Set((subs ?? []).map((s) => s.profile_id)).size;
  return (
    <>
      <SectionHeader
        title={<T k="adminPages.broadcast.title" />}
        description={<T k="adminPages.broadcast.description" />}
      />
      <GlassPanel className="space-y-4 p-5 text-sm">
        <p className="text-fg-secondary">
          <T k="adminPages.broadcast.reachable" vars={{ people, devices }} />
          {pushConfigured() ? "" : <> <T k="adminPages.broadcast.notConfigured" /></>}
        </p>
        <ConfirmActionForm
          action={sendBroadcast}
          hidden={{}}
          trigger={{ labelKey: "adminBroadcast.send" }}
          triggerClassName="h-9 rounded-chip bg-brand-green px-4 text-xs font-semibold text-ink"
          titleKey="adminBroadcast.title"
          bodyKey="adminBroadcast.body"
          confirmKey="adminVerification.confirm"
          successKey="adminBroadcast.done"
          className="space-y-3"
        >
          <label className="block space-y-1">
            <span className="text-xs text-fg-muted"><T k="adminPages.broadcast.sendTo" /></span>
            <select name="audience" defaultValue="creator" className={FIELD}>
              <option value="creator"><T k="adminPages.broadcast.creators" /></option>
              <option value="company"><T k="adminPages.broadcast.companies" /></option>
              <option value="all"><T k="adminPages.broadcast.everyone" /></option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-fg-muted"><T k="adminPages.broadcast.titleField" /></span>
            <input name="title" required minLength={2} maxLength={60} dir="auto" className={FIELD} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-fg-muted"><T k="adminPages.broadcast.bodyField" /></span>
            <textarea name="body" required minLength={2} maxLength={180} rows={3} dir="auto" className={FIELD} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-fg-muted">Opens this page when tapped (optional, e.g. /inbox)</span>
            <input name="url" placeholder="/dashboard" maxLength={80} className={FIELD} />
          </label>
        </ConfirmActionForm>
      </GlassPanel>
    </>
  );
}
