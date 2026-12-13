/** Shared by the server (platform-proof.ts) and the wizard's connect step. */
export type ProofPlatform = "youtube" | "kick" | "tiktok" | "twitch";
export type ConnectOption = { platform: ProofPlatform; startUrl: string; connected: boolean; handle: string | null };
export type ConnectNotice = { kind: "done" | "failed" | "taken"; platform: ProofPlatform } | null;
export type ConnectStepData = { options: ConnectOption[]; connected: number; notice: ConnectNotice };

const PROOF: readonly string[] = ["youtube", "kick", "tiktok", "twitch"];
export function isProofPlatform(v: unknown): v is ProofPlatform {
  return typeof v === "string" && PROOF.includes(v);
}

/** Reads the result a platform connection left in the address (callback routes). */
export function connectNotice(q: { oauth_connected?: string; oauth_error?: string; account_connected?: string; connect_error?: string }): ConnectNotice {
  if (isProofPlatform(q.oauth_connected)) return { kind: "done", platform: q.oauth_connected };
  if (isProofPlatform(q.account_connected)) return { kind: "done", platform: q.account_connected };
  if (isProofPlatform(q.oauth_error)) return { kind: "failed", platform: q.oauth_error };
  if (typeof q.connect_error === "string") {
    const [platform, reason] = q.connect_error.split(":");
    if (isProofPlatform(platform)) return { kind: reason === "taken" ? "taken" : "failed", platform };
  }
  return null;
}

/** The connect step is complete once one platform is connected, or when none can be. */
export function connectStepDone(data: Pick<ConnectStepData, "options" | "connected">): boolean {
  return data.options.length === 0 || data.connected > 0;
}
