import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { siteUrl } from "@/lib/constants/site";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { LandingView } from "@/components/landing/LandingView";

/**
 * Public marketing landing page — reachable without a session (proxy.ts /
 * session.ts treat "/" as a public path). There is still no self-signup
 * anywhere in the product (§4): the "Get started" CTA opens an application
 * (/get-started) that an admin reviews before creating the account.
 *
 * A signed-in visitor never actually sees this component — the proxy's
 * route guard bounces them to /dashboard (or /set-password) before the
 * request reaches here.
 *
 * The exception is a deployment with no (or broken) Supabase configuration.
 * There, /dashboard cannot render at all — requireProfile() reaches for a
 * database it has no usable URL/key for — so this sends a visitor to the UI
 * preview instead, the only thing that deployment can usefully show (same
 * condition that enables those routes — see previewEnabled() in
 * app/preview/layout.tsx).
 */
const DESCRIPTION =
  "Green Light is a vetted sponsorship marketplace for content creators and companies: verified stats, masked negotiations and an AI co-pilot that prices every offer.";

export const metadata: Metadata = {
  title: { absolute: "Green Light Advs | Verified sponsorship deals for creators" },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Green Light",
    title: "Green Light Advs | Verified sponsorship deals for creators",
    description: DESCRIPTION,
    url: "/",
    images: ["/branding/icon_color.png"],
  },
};

export default function RootPage() {
  if (!isSupabaseConfigured()) redirect("/preview/dashboard");
  // Tells search engines what the brand is called, so a search for the name
  // (Green Light, Green Light Advs) can resolve to this site.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl()}/#organization`,
        name: "Green Light",
        alternateName: ["Green Light Advs", "greenlightadvs"],
        url: siteUrl(),
        logo: `${siteUrl()}/branding/icon_color.png`,
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl()}/#website`,
        name: "Green Light",
        alternateName: "Green Light Advs",
        url: siteUrl(),
        description: DESCRIPTION,
        publisher: { "@id": `${siteUrl()}/#organization` },
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingView />
    </>
  );
}
