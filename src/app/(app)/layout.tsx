import { T } from "@/components/ui/T";
import { AppBackdrop } from "@/components/ui/AppBackdrop";
import { Toaster } from "@/components/ui/Toaster";
import { ShellRole } from "@/components/dashboard/ShellRole";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { TopBar } from "@/components/dashboard/TopBar";
import { PageTransition } from "@/components/ui/PageTransition";
import { requireProfile } from "@/lib/auth";
import { isCreatorLocked } from "@/lib/subscription";
import { GAssistant } from "@/components/g/GAssistant";
import { TaxonomyProvider } from "@/components/TaxonomyProvider";
import { getTaxonomy } from "@/lib/taxonomy-server";

/**
 * Authenticated app shell. The middleware guards the route group already; the
 * `requireProfile()` call re-checks server-side on every render (§4, §12).
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireProfile();
  const taxonomy = await getTaxonomy();

  return (
    <TaxonomyProvider value={taxonomy}>
    <div className="mx-auto flex w-full max-w-[1680px] gap-5 p-4 lg:gap-6 lg:p-6 2xl:p-8">
      <a
        href="#main-content"
        className="sr-only z-[70] rounded-full bg-forest px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus-visible:focus-ring"
      >
        <T k="topbar.skipToContent" />
      </a>
      <AppBackdrop still />
      <Sidebar role={profile.role} name={profile.full_name} avatarUrl={profile.avatar_url} locked={isCreatorLocked(profile)} />
      {/* pb-24: the last content can always scroll clear of the fixed G launcher. */}
      <div className="min-w-0 flex-1 pb-24">
        <TopBar profile={profile} />
        <main id="main-content" tabIndex={-1} className="outline-none">
          <ShellRole role={profile.role}><PageTransition>{children}</PageTransition></ShellRole>
        </main>
      </div>
      <Toaster />
      {/* G is mounted once in the shell, so its conversation survives navigation. */}
      <GAssistant userId={profile.id} role={profile.role} />
    </div>
    </TaxonomyProvider>
  );
}
