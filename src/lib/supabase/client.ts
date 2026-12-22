import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/types/database";

/**
 * Browser-side Supabase client. Only ever uses the publishable/anon key.
 *
 * Passkeys (2026-12-22) are experimental in supabase-js and must be opted into
 * on the client; the browser client is a singleton, so the flag is set here
 * for every caller. It only unlocks the methods: the Supabase project still
 * refuses them until Passkeys are switched on in its dashboard.
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { experimental: { passkey: true } } },
  );
}
