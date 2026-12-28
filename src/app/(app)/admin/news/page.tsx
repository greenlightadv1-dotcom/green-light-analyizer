import type { Metadata } from "next";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { ConfirmActionForm } from "@/components/ui/ConfirmActionForm";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { NEWS_SOURCES, newsEnabled } from "@/lib/news/sources";
import { utcStamp } from "@/lib/ui/format";
import { refreshNewsNow } from "./actions";
import { sourceName } from "@/lib/news/queries";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: "Official news" };
export const dynamic = "force-dynamic";
// The refresh waits 5.5 s between GDELT requests (§51).
// GDELT is slow (one request every 5.5 s, up to 25 s each); fluid compute allows 300 s.
export const maxDuration = 300;

/** Admin-only: the allow-listed official sources, what is stored, and a manual refresh. */
export default async function AdminNewsPage() {
  await requireRole("admin");
  const { data: items, error } = await createAdminClient().from("news_items").select("*").order("published_at", { ascending: false }).limit(60);
  return (
    <>
      <SectionHeader
        title={<T k="adminPages.news.title" />}
        description={<T k="adminPages.news.description" />}
      />
      <GlassPanel className="mb-4 space-y-3 p-5 text-sm">
        <p className="text-fg"><T k="adminPages.news.monitoring" /> <strong>{newsEnabled() ? <T k="adminPages.news.enabled" /> : <T k="adminPages.news.off" />}</strong></p>
        <ul className="list-disc ps-5 text-xs text-fg-secondary">{NEWS_SOURCES.map((s) => <li key={s.id}>{s.name}</li>)}<li>GDELT (gdeltproject.org): every niche a creator follows</li></ul>
        {error ? <p className="text-xs text-fg-muted"><T k="adminPages.news.notReady" /></p> : (
          <ConfirmActionForm action={refreshNewsNow} hidden={{}} trigger={{ labelKey: "adminNews.refresh" }} triggerClassName="h-9 rounded-chip bg-brand-green px-3 text-xs font-semibold text-ink" titleKey="adminNews.refreshTitle" bodyKey="adminNews.refreshBody" confirmKey="adminVerification.confirm" successKey="adminVerification.done" />
        )}
      </GlassPanel>
      <GlassPanel className="overflow-hidden">
        <ul className="divide-y divide-line text-sm">
          {(items ?? []).map((i) => (
            <li key={`${i.source_id}-${i.url}`} className="px-5 py-2">
              <a href={i.url} target="_blank" rel="noopener noreferrer" className="text-fg underline-offset-2 hover:underline" dir="auto">{i.title}</a>
              <span className="block text-xs text-fg-muted">{sourceName(i.source_id, i.publisher)} · <T k="adminPages.news.published" /> {utcStamp(i.published_at)} · <T k="adminPages.news.retrieved" /> {utcStamp(i.retrieved_at)}</span>
            </li>
          ))}
          {!items?.length ? <li className="px-5 py-4 text-fg-muted"><T k="adminPages.news.empty" /></li> : null}
        </ul>
      </GlassPanel>
    </>
  );
}
