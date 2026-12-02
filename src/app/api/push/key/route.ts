import { NextResponse } from "next/server";
import { loadApiSession } from "@/lib/api-session";
import { vapidPublicKeyForClients } from "@/lib/push/send";

/**
 * The VAPID public key devices subscribe with, derived on the server from the
 * private key so the two can never disagree. Public by nature (it is sent in
 * every push request), but kept behind the session like the other push routes.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await loadApiSession();
  if (!session.ok) return NextResponse.json({ error: session.error }, { status: session.status });
  const key = vapidPublicKeyForClients();
  if (!key) return NextResponse.json({ error: "unconfigured" }, { status: 503 });
  return NextResponse.json({ key }, { headers: { "cache-control": "no-store" } });
}
