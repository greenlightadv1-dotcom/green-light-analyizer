"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { disconnect } from "@/lib/mcp/oauth-server";

/**
 * Settings → Claude (§44): disconnect one of the person's own connector
 * connections. Scoped to the session's own profile id; the grant id only
 * picks which of their own rows. Claude's next call then gets a 401.
 */
export async function disconnectClaude(grantId: string): Promise<{ ok: boolean }> {
  const profile = await requireProfile();
  if (typeof grantId !== "string" || !/^[0-9a-f-]{36}$/i.test(grantId)) return { ok: false };
  const ok = await disconnect(profile.id, grantId);
  if (ok) revalidatePath("/settings");
  return { ok };
}
