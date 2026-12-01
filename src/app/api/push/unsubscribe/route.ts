import { NextResponse, type NextRequest } from "next/server";
import { loadApiSession } from "@/lib/api-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

/**
 * Removes one of the caller's push subscriptions (they turned notifications off
 * on this device). Scoped to the session's own id, so a caller can only delete
 * their own row even though the delete runs with the service role.
 */
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const session = await loadApiSession();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  let endpoint: unknown;
  try {
    endpoint = ((await request.json()) as { endpoint?: unknown }).endpoint;
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  if (typeof endpoint !== "string" || endpoint.length === 0) {
    return NextResponse.json({ error: "invalid_endpoint" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("push_subscriptions")
    .delete()
    .eq("profile_id", session.profile.id)
    .eq("endpoint", endpoint);

  if (error) {
    log.error("push.unsubscribe_failed", { error });
    return NextResponse.json({ error: "delete_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
