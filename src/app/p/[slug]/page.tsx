import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { PrintButton } from "@/components/ui/PrintButton";
import { ThemedLogo } from "@/components/brand/ThemedLogo";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { PLATFORM_LABELS } from "@/lib/media-kit/platforms";
import { socialUrl } from "@/lib/media-kit/social-url";
import type { CreatorPublicProfile, PublicPortfolioItem } from "@/lib/types/database";
import { T } from "@/components/ui/T";
import { VerifiedBadge } from "@/components/verified/VerifiedBadge";
import { loadVerifiedBySlug } from "@/lib/verified/server";

/**
 * Public shareable profile — greenlightadvs.com/p/<slug> (§ Media Kit's
 * "Shareable Profile Link generator"). Reachable signed-out, on purpose: this
 * is what a creator sends a sponsor. Reads exclusively through
 * public.creator_public_profile() (migration 0017), a SECURITY DEFINER RPC
 * whose column list is fixed in its own SQL — there is no query shape here
 * that could reach primary_email, inbound_alias, role or subscription data.
 */

async function fetchProfile(slug: string): Promise<CreatorPublicProfile | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("creator_public_profile", { p_slug: slug });
    return data?.[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Public portfolio items (migration 0028): only items the creator marked
 * public, only when they turned the section on, and a brand name only where
 * they recorded the brand's consent. Before 0028 is applied the RPC does not
 * exist and the section is simply absent.
 */
async function fetchPortfolio(slug: string): Promise<PublicPortfolioItem[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("creator_public_portfolio", { p_slug: slug });
    return data ?? [];
  } catch {
    return [];
  }
}

const WORK_PLATFORM: Record<string, string> = { youtube: "YouTube", twitch: "Twitch", kick: "Kick", instagram: "Instagram", tiktok: "TikTok", x: "X", other: "" };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = await fetchProfile(slug);
  return { title: profile ? `${profile.full_name} — Green Light` : "Profile not found" };
}

const SOCIAL_ORDER = ["youtube", "instagram", "tiktok", "x", "twitch"] as const;
const SOCIAL_LABELS: Record<(typeof SOCIAL_ORDER)[number], string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  x: "X",
  twitch: "Twitch",
};

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const profile = await fetchProfile(slug);
  if (!profile) notFound();
  const [portfolio, verified] = await Promise.all([
    fetchPortfolio(slug),
    // "Verified by Green Light" (v0.1.1): worked out from the rows on every visit.
    loadVerifiedBySlug(slug).catch(() => null),
  ]);

  const socialEntries = SOCIAL_ORDER.filter((key) => profile.social_links?.[key]);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-4 py-12">
      <ThemedLogo size={40} />

      <GlassPanel className="mt-8 w-full p-8 text-center">
        <div className="mx-auto h-20 w-20 overflow-hidden rounded-full border border-fg/10 bg-fg/5">
          {profile.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- arbitrary external URL, see CreatorProfileCard.
            <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-2xl font-semibold text-fg-muted">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <h1 className="mt-4 text-xl font-semibold text-fg">{profile.full_name}</h1>

        {verified?.status.verified ? (
          <div className="mt-2 flex justify-center">
            <VerifiedBadge href={`/p/${slug}/verified`} />
          </div>
        ) : null}

        <p className="mt-1 text-xs text-fg-muted">
          {[profile.country, profile.primary_language].filter(Boolean).join(" · ") || null}
        </p>

        {profile.bio ? (
          <p className="mt-4 text-sm leading-relaxed text-fg/70">{profile.bio}</p>
        ) : null}

        {profile.platforms?.length ? (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {profile.platforms.map((platform) => (
              <span
                key={platform}
                className="rounded-md border border-fg/10 bg-fg/5 px-2.5 py-1 text-xs text-fg/60"
              >
                {PLATFORM_LABELS[platform]}
              </span>
            ))}
          </div>
        ) : null}

        {socialEntries.length ? (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {socialEntries.map((key) => {
              const label = `${SOCIAL_LABELS[key]}: ${profile.social_links?.[key]}`;
              const href = socialUrl(key, profile.social_links?.[key]);
              const cls = "rounded-lg border border-fg/10 bg-fg/5 px-3 py-1.5 text-xs text-fg/70";
              return href ? (
                <a key={key} href={href} target="_blank" rel="noopener noreferrer nofollow" className={`${cls} underline-offset-2 hover:underline`}>
                  {label}
                </a>
              ) : (
                <span key={key} className={cls}>{label}</span>
              );
            })}
          </div>
        ) : null}

        {profile.base_rate_usd !== null ? (
          <p className="mt-6 rounded-control border border-brand-green/25 bg-brand-green/8 px-4 py-2.5 text-sm font-semibold text-accent">
            ${profile.base_rate_usd.toLocaleString("en-US")}+
          </p>
        ) : null}
      </GlassPanel>

      {portfolio.length ? (
        <GlassPanel className="mt-4 w-full p-6">
          <h2 className="text-base font-semibold text-fg"><T k="authPages.publicProfile.selectedWork" /></h2>
          <ul className="mt-3 divide-y divide-fg/5">
            {portfolio.map((item, i) => (
              <li key={i} className="py-3 text-sm">
                <p dir="auto" className="font-medium [overflow-wrap:anywhere] text-fg">{item.title}</p>
                <p className="text-xs text-fg-muted">
                  {[item.platform ? WORK_PLATFORM[item.platform] : "", item.brand_name ?? "", item.published_on ?? ""].filter(Boolean).join(" · ")}
                </p>
                {item.description ? <p dir="auto" className="mt-1 text-fg/70 [overflow-wrap:anywhere]">{item.description}</p> : null}
                {item.url ? (
                  <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 block text-xs break-all text-fg-muted underline">
                    {item.url}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </GlassPanel>
      ) : null}

      <div className="mt-6">
        <PrintButton />
      </div>

      <p className="mt-6 text-center text-xs leading-relaxed text-fg-muted">
        <T k="authPages.publicProfile.footer" vars={{ name: profile.full_name }} />
      </p>
    </div>
  );
}
