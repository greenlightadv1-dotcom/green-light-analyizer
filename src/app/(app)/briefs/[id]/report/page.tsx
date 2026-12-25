import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CampaignReportView } from "@/components/campaign/CampaignReportView";
import { requireRole } from "@/lib/auth";
import { loadCampaignReport } from "@/lib/campaign/server";
import { getBrief } from "@/lib/collab/queries";

export const metadata: Metadata = { title: "Campaign report" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A campaign's report (0059): the company that owns the brief, or an admin
 * (read-only). The brief is read with the caller's own client (RLS), and a
 * company that is not its owner gets a 404, so the service-role reads inside
 * loadCampaignReport only ever run for a viewer allowed to see this brief.
 */
export default async function CampaignReportPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireRole("company", "admin");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const brief = await getBrief(id);
  if (!brief) notFound();
  const owner = profile.role === "company" && brief.company_id === profile.id;
  if (!owner && profile.role !== "admin") notFound();

  const report = await loadCampaignReport(brief);
  return (
    <CampaignReportView
      briefId={brief.id}
      briefTitle={brief.title}
      rows={report.rows}
      totals={report.totals}
      tracking={report.tracking}
      origin={report.origin}
      generatedAt={report.generatedAt}
      canEdit={owner}
    />
  );
}
