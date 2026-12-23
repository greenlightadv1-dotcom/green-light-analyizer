import { LandingNav } from "@/components/landing/LandingNav";
import { ContactFooter } from "@/components/landing/ContactFooter";
import { FreeMonthPopup } from "@/components/landing/FreeMonthPopup";
import { LandingRedesign } from "@/components/landing/redesign/LandingRedesign";

/**
 * Public marketing landing page (src/app/page.tsx), redesigned 2026-12-12
 * (owner-approved). The page body is LandingRedesign; the nav and the footer
 * stay the existing React components, so sign-in, the language and theme
 * menus and the legal links work exactly as before.
 *
 * No PageTransition wrapper here: its transform would turn G's fixed canvas
 * into one that scrolls with the page.
 */
export function LandingView() {
  return (
    <div className="min-h-screen">
      <LandingNav />
      <main>
        <LandingRedesign />
      </main>
      <ContactFooter />
      {/* "Apply now, get a month free": opens a few seconds in, once per browser. */}
      <FreeMonthPopup />
    </div>
  );
}
