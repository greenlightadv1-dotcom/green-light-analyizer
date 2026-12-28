import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/is-configured";

/**
 * "Work with me through Green Light" on the public media kit (CLAUDE.md §55).
 * The page never shows an email, phone or account id: this route turns the
 * slug into the next step on the server.
 *   - signed out            -> sign in (or register from there), then back here
 *   - a company or an admin -> Discover, with this creator open, to send an offer
 *   - anyone else           -> back to the media kit
 */
export const dynamic = "force-dynamic";

const SLUG = /^[a-z0-9_.-]{1,80}$/i;

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const back = new URL(`/p/${encodeURIComponent(slug)}`, request.url);
  if (!SLUG.test(slug) || !isSupabaseConfigured()) return NextResponse.redirect(back);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", `/p/${slug}/hire`);
    return NextResponse.redirect(login);
  }

  const admin = createAdminClient();
  const [{ data: me }, { data: creator }] = await Promise.all([
    admin.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    admin.from("profiles").select("id").eq("shareable_slug", slug).eq("role", "creator").is("banned_at", null).maybeSingle(),
  ]);
  if (!creator || (me?.role !== "company" && me?.role !== "admin")) return NextResponse.redirect(back);
  return NextResponse.redirect(new URL(`/discover?creator=${creator.id}`, request.url));
}
