import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CollaborationDetailView } from "@/components/collab/CollaborationDetailView";
import { requireRole } from "@/lib/auth";
import { trackingLinkFor } from "@/lib/campaign/server";
import { applyDeadlines, briefTitlesFor, displayNames, getBrief, getCollaboration } from "@/lib/collab/queries";

export const metadata: Metadata = { title: "Collaboration" };

/**
 * One collaboration. Read under RLS, so a non-party gets a 404; the side
 * comes from the session, never from the URL. Admins see it read-only.
 */
export default async function CollaborationPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireRole("creator", "company", "admin");
  const { id } = await params;
  // Deemed approvals and receipts (0062) are settled before anyone reads the
  // page, so both sides see the same state. The function only acts on a
  // deadline that has passed; it is a no-op for a non-party's id because the
  // RLS read below still decides what is shown.
  await applyDeadlines(id);
  const found = await getCollaboration(id);
  if (!found) notFound();
  const { collaboration: c, deliverables, events } = found;
  const side =
    profile.role === "company" && c.company_id === profile.id ? "company"
    : profile.role === "creator" && c.creator_id === profile.id ? "creator"
    : null;
  if (!side && profile.role !== "admin") notFound();

  const [brief, titles, names, tracking] = await Promise.all([
    getBrief(c.brief_id),
    briefTitlesFor([c]),
    displayNames([c.company_id, c.creator_id, c.proposed_by, ...events.map((e) => e.actor_id)]),
    // The creator's own campaign tracking link (0059); only for the creator of this collaboration.
    side === "creator" ? trackingLinkFor(c) : Promise.resolve(null),
  ]);
  return (
    <CollaborationDetailView
      side={side}
      isAdmin={profile.role === "admin"}
      viewerId={profile.id}
      collaboration={c}
      deliverables={deliverables}
      events={events}
      brief={brief}
      briefTitle={titles.get(c.brief_id) ?? ""}
      names={Object.fromEntries(names)}
      trackingLink={tracking && tracking.available ? { url: tracking.url, destination: tracking.destination } : null}
      reportHref={side === "company" || (!side && profile.role === "admin") ? `/briefs/${c.brief_id}/report` : null}
    />
  );
}
