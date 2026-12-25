import type { Metadata } from "next";
import { GetStartedShell } from "@/components/get-started/GetStartedShell";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { T } from "@/components/ui/T";
import { readStopToken } from "@/lib/invites/tokens";
import { inviteKey } from "@/lib/invites/server";
import { stopInvitations } from "./actions";

export const metadata: Metadata = { title: "Stop invitations", referrer: "no-referrer", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * Public, linked from every "invite to join" email. Opening the page changes
 * nothing (mail scanners open links); only the button records the stop.
 */
export default async function StopInvitationsPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string; state?: string }>;
}) {
  const { t, state } = await searchParams;
  const k = inviteKey();
  const valid = Boolean(t && k && readStopToken(t, k));
  const shown = state === "done" || state === "failed" || state === "invalid" ? state : valid ? "ask" : "invalid";

  return (
    <GetStartedShell>
      <section className="mx-auto max-w-xl space-y-4 px-4 pt-16 pb-20 sm:px-6">
        <h1 className="text-3xl font-bold text-fg sm:text-4xl"><T k="invites.stop.title" /></h1>
        <GlassPanel className="space-y-4 p-6 text-sm text-fg">
          {shown === "ask" ? (
            <>
              <p><T k="invites.stop.ask" /></p>
              <form action={stopInvitations}>
                <input type="hidden" name="t" value={t} />
                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-full bg-forest px-5 text-sm font-semibold text-white transition hover:bg-forest-strong focus-visible:focus-ring dark:bg-brand-green dark:text-ink"
                >
                  <T k="invites.stop.button" />
                </button>
              </form>
            </>
          ) : (
            <p><T k={`invites.stop.${shown}`} /></p>
          )}
        </GlassPanel>
      </section>
    </GetStartedShell>
  );
}
