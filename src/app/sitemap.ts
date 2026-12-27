import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/constants/site";

/**
 * Only the public marketing page is listed.
 *
 * Creator profiles at /p/<slug> are deliberately NOT enumerated here, even
 * though robots.txt allows crawling them. Each profile is individually public
 * — that is what the shareable link is for — but a sitemap listing every one
 * of them would publish the platform's entire creator roster as a single
 * machine-readable file, which is a different disclosure from "this creator
 * shared their own link." A profile still gets indexed the moment a sponsor
 * or the creator links to it.
 *
 * If the client decides an enumerable directory is wanted, this is where it
 * goes: query profiles for non-null shareable_slug and map to /p/<slug>.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();

  return [
    {
      url: base,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
    // Listed so the URLs a Google or Meta reviewer is given are discoverable
    // and demonstrably part of the site, not orphan pages.
    // The public application page that replaced the external access link.
    {
      url: `${base}/get-started`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    // The free "Know your worth" price calculator (public, no sign-in).
    {
      url: `${base}/know-your-worth`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    // How to add Green Light to Claude as a connector (§44).
    {
      url: `${base}/claude`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    // The "link in bio" page: Green Light's social accounts in one place.
    {
      url: `${base}/links`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${base}/terms`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${base}/privacy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    // The Arabic Terms and Privacy Policy (2026-12-26).
    {
      url: `${base}/terms/ar`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${base}/privacy/ar`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
