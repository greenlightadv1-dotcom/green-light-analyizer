import { ImageResponse } from "next/og";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";
import { loadVerifiedBySlug } from "@/lib/verified/server";

/**
 * The badge image, /p/<slug>/verified/badge (v0.1.1): a PNG the creator puts
 * in a media kit or on a website, linked to /p/<slug>/verified. It is served
 * only while the creator is verified; once the badge lapses this answers 404,
 * so an embedded copy stops showing instead of claiming something stale.
 * English only: the bundled font has no Arabic letters, and the page it links
 * to is in the reader's language.
 */
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = isSupabaseConfigured() ? await loadVerifiedBySlug(slug) : null;
  if (!found?.status.verified) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "transparent",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 22,
            padding: "22px 40px 22px 26px",
            borderRadius: 999,
            background: "#FFFFFF",
            border: "3px solid #62E823",
          }}
        >
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 999,
              background: "#62E823",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="44" height="44" viewBox="0 0 20 20">
              <path d="M4.8 10.4l3.4 3.4 7-7.3" fill="none" stroke="#0E1210" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 26, letterSpacing: 4, color: "#0F3B2C" }}>VERIFIED BY</span>
            <span style={{ fontSize: 50, fontWeight: 700, color: "#0E1210", lineHeight: 1.05 }}>Green Light</span>
          </div>
        </div>
      </div>
    ),
    { width: 600, height: 180 },
  );
  // Short cache: a lapsed badge must stop showing within the hour.
  image.headers.set("Cache-Control", "public, max-age=600, s-maxage=3600");
  return image;
}
