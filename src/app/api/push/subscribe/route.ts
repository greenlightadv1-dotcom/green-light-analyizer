import { consumeRateLimit } from "@/lib/rate-limit";
import { isPushServiceEndpoint } from "@/lib/push/endpoint";
import { NextResponse, type NextRequest } from "next/server";
import { loadApiSession } from "@/lib/api-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

/**
 * Stores the browser's PushSubscription for the signed-in creator so the
 * server can deliver Web Push. Writes go through the service role scoped to the
 * session's own id — the profile_id is never taken from the request body, so a
 * caller can only ever subscribe themselves (migration 0045 has no INSERT grant
 * for authenticated, same boundary as 0022/0044).
 *
 * Excluded from the session proxy like the other API routes; must stay dynamic.
 */
export const dynamic = "force-dynamic";

type Body = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };

function validString(v: unknown, min: number, max: number): v is string {
  return typeof v === "string" && v.length >= min && v.length <= max;
}

export async function POST(request: NextRequest) {
  const session = await loadApiSession();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  const endpoint = body.endpoint;
  const p256dh = body.keys?.p256dh;
  const auth = body.keys?.auth;

  if (
    !validString(endpoint, 12, 1000) ||
    !isPushServiceEndpoint(endpoint) ||
    !validString(p256dh, 80, 200) ||
    !validString(auth, 16, 60)
  ) {
    return NextResponse.json({ error: "invalid_subscription" }, { status: 400 });
  }

  if (!(await consumeRateLimit("push_subscribe", session.profile.id)).allowed) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const admin = createAdminClient();
  // A person has a handful of devices; cap the rows so one account cannot make
  // every push fan out to hundreds of endpoints.
  const { count } = await admin.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("profile_id", session.profile.id);
  if ((count ?? 0) >= 10) {
    const { data: known } = await admin.from("push_subscriptions").select("id").eq("endpoint", endpoint).eq("profile_id", session.profile.id).maybeSingle();
    if (!known) return NextResponse.json({ error: "too_many_devices" }, { status: 409 });
  }
  const { error } = await admin.from("push_subscriptions").upsert(
    {
      profile_id: session.profile.id,
      endpoint,
      p256dh,
      auth,
      user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
      last_used_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );

  if (error) {
    log.error("push.subscribe_failed", { error });
    return NextResponse.json({ error: "store_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
