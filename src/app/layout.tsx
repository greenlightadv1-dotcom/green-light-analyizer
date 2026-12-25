import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LocaleProvider } from "@/components/LocaleProvider";
import { siteUrl } from "@/lib/constants/site";
import "./globals.css";

/**
 * Typography (2026-12): one family for the whole site, IBM Plex Sans Arabic.
 * It carries Latin and Arabic glyphs in matching weights, so a mixed line no
 * longer switches typeface mid-sentence. The files are the owner-supplied
 * static weights (SIL OFL, see ./fonts/OFL.txt), subset to Latin + Arabic and
 * self-hosted by next/font. --font-sans (globals.css) puts it first.
 */
const plex = localFont({
  src: [
    { path: "./fonts/IBMPlexSansArabic-Regular.woff", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSansArabic-Medium.woff", weight: "500", style: "normal" },
    { path: "./fonts/IBMPlexSansArabic-SemiBold.woff", weight: "600", style: "normal" },
    { path: "./fonts/IBMPlexSansArabic-Bold.woff", weight: "700", style: "normal" },
  ],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Green Light",
    template: "%s · Green Light",
  },
  description: "Your Personal Business Manager.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/branding/icon_color.png",
    apple: "/branding/icon_color.png",
  },
  appleWebApp: {
    capable: true,
    title: "Green Light",
    statusBarStyle: "default",
  },
  // Meta Business Manager proof that we own greenlightadvs.com. Public by design.
  verification: {
    other: { "facebook-domain-verification": "ymkwdu7cyz7o04ukdcil8iz1k57cbj" },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F3EE" },
    { media: "(prefers-color-scheme: dark)", color: "#0B110E" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={plex.variable} suppressHydrationWarning>
      {/* No bg-/text- utility classes here on purpose: globals.css's `body`
          selector owns background + color now (theme-reactive), and a
          class utility here would out-specificity it in light mode. */}
      <body className="min-h-screen antialiased">
        <LocaleProvider>
          <ThemeProvider>
            {children}
          </ThemeProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
