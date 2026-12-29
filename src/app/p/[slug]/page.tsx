import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import type { CreatorPublicProfile, PublicPortfolioItem } from "@/lib/types/database";
import { loadVerifiedBySlug } from "@/lib/verified/server";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { EMPTY_KIT, kitViewer, lockKit, parsePublicKit, seesNumbers, stripContact, type KitViewer, type PublicKit } from "@/lib/media-kit/public-kit";
import { kitLang } from "@/lib/media-kit/public-kit-copy";
import { PublicKitView } from "@/components/public-kit/PublicKitView";

/**
 * Public media kit — greenlightadvs.com/p/<slug> (CLAUDE.md §55). Reachable
 * signed-out, on purpose: this is what a creator sends a sponsor. Reads only
 * through SECURITY DEFINER RPCs with fixed field lists:
 * creator_public_profile (0017), creator_public_portfolio (0028) and
 * creator_public_media_kit (0070). None can reach primary_email,
 * inbound_alias, role, subscription, rate card or deal data, and each honours
 * the creator's own section switches. The bio is shown with phone numbers and
 * emails taken out, whatever was saved before §55.
 *
 * The numbers stay inside Green Light (owner's ask, 2026-12-29): only an
 * active company, an admin or the creator sees them. For anyone else the kit
 * is passed through lockKit here on the server, so no figure is ever sent to
 * the browser; the page shows those sections closed, with a sign-in button.
 * creator_public_media_kit applies the same rule itself from 0071.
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

/** Only items the creator marked public, only when they turned the section on (0028). */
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

/** The numbers, videos and content profile (0070). Before 0070 the RPC does not exist: the page shows the rest. */
async function fetchKit(slug: string): Promise<PublicKit> {
  if (!isSupabaseConfigured()) return EMPTY_KIT;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("creator_public_media_kit", { p_slug: slug });
    return error ? EMPTY_KIT : parsePublicKit(data);
  } catch {
    return EMPTY_KIT;
  }
}

/** Signed out, a signed-in non-company, an active company or admin, or the creator. Errors count as a guest. */
async function fetchViewer(slug: string): Promise<KitViewer> {
  if (!isSupabaseConfigured()) return "guest";
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return "guest";
    const admin = createAdminClient();
    const [{ data: me }, { data: creator }] = await Promise.all([
      admin.from("profiles").select("role, account_status, banned_at").eq("id", user.id).maybeSingle(),
      admin.from("profiles").select("id").eq("shareable_slug", slug).eq("role", "creator").maybeSingle(),
    ]);
    return kitViewer({
      signedIn: true,
      role: me?.role ?? null,
      accountStatus: me?.account_status ?? null,
      banned: !!me?.banned_at,
      isOwner: !!creator && creator.id === user.id,
    });
  } catch {
    return "guest";
  }
}

export const viewport: Viewport = { themeColor: "#050B08" };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const profile = await fetchProfile(slug);
  if (!profile) return { title: "Profile not found" };
  const description = stripContact(profile.bio).slice(0, 160) || `${profile.full_name} · Media kit on Green Light`;
  return {
    // The root layout adds "· Green Light".
    title: `${profile.full_name} — Media kit`,
    description,
    openGraph: { title: `${profile.full_name} · Green Light`, description, ...(profile.avatar_url ? { images: [profile.avatar_url] } : {}) },
  };
}

export default async function PublicProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await fetchProfile(slug);
  if (!profile) notFound();
  const [portfolio, verified, rawKit, locale, viewer] = await Promise.all([
    fetchPortfolio(slug),
    // "Verified by Green Light" (v0.1.1): worked out from the rows on every visit.
    loadVerifiedBySlug(slug).catch(() => null),
    fetchKit(slug),
    getRequestLocale(),
    fetchViewer(slug),
  ]);
  const kit = seesNumbers(viewer) && !rawKit.locked ? rawKit : lockKit(rawKit);

  return (
    <PublicKitView
      lang={kitLang(locale)}
      slug={slug}
      profile={{
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        bio: stripContact(profile.bio),
        country: profile.country,
        primary_language: profile.primary_language,
        social_links: profile.social_links,
        base_rate_usd: profile.base_rate_usd === null ? null : Number(profile.base_rate_usd),
        platforms: profile.platforms ?? [],
      }}
      kit={kit}
      viewer={viewer}
      portfolio={portfolio}
      verified={!!verified?.status.verified}
    />
  );
}
