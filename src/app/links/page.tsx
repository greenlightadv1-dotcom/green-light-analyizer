import type { Metadata, Viewport } from "next";
import { LinksView } from "@/components/links/LinksView";

export const metadata: Metadata = {
  title: "تواصل معنا · Links",
  description: "Green Light على إنستجرام وتيك توك ويوتيوب وديسكورد وواتساب. مدير أعمال ذكي لكل صانع محتوى.",
  alternates: { canonical: "/links" },
  openGraph: {
    title: "Green Light · تواصل معنا",
    description: "كل حسابات Green Light في مكان واحد.",
    url: "/links",
    images: ["/branding/icon_color.png"],
  },
};

/** The page has its own dark background, whatever the site theme. */
export const viewport: Viewport = {
  themeColor: "#050B08",
};

/**
 * The "link in bio" page: the one address that goes in Green Light's social
 * bios. Public (lib/supabase/session.ts PUBLIC_PATHS), static, no data.
 */
export default function LinksPage() {
  return <LinksView />;
}
