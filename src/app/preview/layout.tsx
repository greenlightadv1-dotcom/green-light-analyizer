import { T } from "@/components/ui/T";
import { notFound } from "next/navigation";
import { AppBackdrop } from "@/components/ui/AppBackdrop";
import { Toaster } from "@/components/ui/Toaster";
import { ShellRole } from "@/components/dashboard/ShellRole";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { TopBar } from "@/components/dashboard/TopBar";
import { PageTransition } from "@/components/ui/PageTransition";
import { mockProfile } from "@/lib/preview/mock";
import { GAssistant } from "@/components/g/GAssistant";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";

/**
 * UI preview shell — CLAUDE.md has no section for this; it exists so the
 * interface can be reviewed in a browser before the real keys are wired up.
 *
 * Deliberately NOT inside the (app) route group. That group's layout calls
 * requireProfile(), and the correct way to preview a gated app is to render
 * the same components outside the gate — never to add a bypass inside it. No
 * code path here can reach the real one, and the admin gate is untouched.
 *
 * Nothing here reads the database or any environment variable, which is what
 * lets it deploy with no configuration at all.
 *
 * Availability is self-limiting: these routes exist only while the app has no
 * usable Supabase configuration — that is, only while the real product cannot
 * run anyway. The moment both NEXT_PUBLIC_SUPABASE_URL and
 * NEXT_PUBLIC_SUPABASE_ANON_KEY are set to something usable, every route here
 * starts returning 404 with nothing to remember to delete. A partial or
 * malformed config (one var set, the other missing or blank) counts as "not
 * configured" here too, so this stays the fallback rather than a 404 stacked
 * on top of the real app's own 500. NEXT_PUBLIC_ENABLE_UI_PREVIEW=1 forces
 * these routes on alongside a configured app, for reviewing the UI on staging.
 */
function previewEnabled() {
  if (process.env.NEXT_PUBLIC_ENABLE_UI_PREVIEW === "1") return true;
  // Visual-check branches only (claude/uicheck-*); inert on main and in production.
  if (process.env.VERCEL_GIT_COMMIT_REF?.startsWith("claude/uicheck-")) return true;
  return !isSupabaseConfigured();
}
export default function PreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!previewEnabled()) notFound();

  return (
    <div className="mx-auto flex w-full max-w-[1680px] gap-5 p-4 lg:gap-6 lg:p-6 2xl:p-8">
      <a
        href="#main-content"
        className="sr-only z-[70] rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus-visible:focus-ring"
      >
        <T k="topbar.skipToContent" />
      </a>
      <AppBackdrop still />
      <Toaster />
      <Sidebar role={mockProfile.role} name={mockProfile.full_name} basePath="/preview" />
      {/* pb-24: the last content can always scroll clear of the fixed G launcher. */}
      <div className="min-w-0 flex-1 pb-24">
        <div className="mb-4 rounded-control border border-warning/25 bg-warning/10 px-4 py-2.5 text-xs leading-relaxed text-warning">
          <strong className="font-semibold">Interface preview.</strong> Every
          name, figure and message on these screens is invented, and nothing is
          saved. The real product is admin-gated and holds no data yet.
        </div>

        <TopBar profile={mockProfile} basePath="/preview" demo />
        <main id="main-content" tabIndex={-1} className="outline-none">
          <ShellRole role={mockProfile.role}><PageTransition>{children}</PageTransition></ShellRole>
        </main>
      </div>
      {/* Preview has no session: G renders, but answers with a preview notice. */}
      <GAssistant userId="preview" role={mockProfile.role} demo basePath="/preview" />
    </div>
  );
}
