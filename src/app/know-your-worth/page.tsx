import type { Metadata } from "next";
import { WorthCalculator } from "@/components/worth/WorthCalculator";

export const metadata: Metadata = {
  title: "Know your worth · اعرف قيمتك",
  description:
    "A free sponsorship price calculator for creators: type your views, followers, niche and audience and see a fair price for each kind of sponsorship.",
  alternates: { canonical: "/know-your-worth" },
  openGraph: {
    title: "Green Light · اعرف قيمتك",
    description: "حاسبة مجانية: اعرف السعر العادل لإعلاناتك على يوتيوب وتيك توك وإنستجرام وتويتش وكيك.",
    url: "/know-your-worth",
    images: ["/branding/icon_color.png"],
  },
};

/**
 * "Know your worth" (owner's release plan v0.1.0, started 2026-12-25).
 * Public, like /how-money-works (lib/supabase/session.ts PUBLIC_PATHS): it
 * doubles as marketing, and a creator can use it before applying. No data is
 * read or written; the prices are computed in the browser from the same
 * fixedPrice() the analyzer uses.
 */
export default function KnowYourWorthPage() {
  return <WorthCalculator />;
}
