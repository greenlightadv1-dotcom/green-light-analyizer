import type { Metadata } from "next";
import { ClaudeConnectorView } from "@/components/claude/ClaudeConnectorView";
import { headers } from "next/headers";
import { siteUrl } from "@/lib/constants/site";
import { MCP_PATH, connectorOrigin } from "@/lib/mcp/oauth-core";

export const metadata: Metadata = {
  title: "Green Light for Claude · Green Light في Claude",
  description:
    "Add Green Light to Claude as a connector: follow your deals, draft replies to sponsors and plan content in your own style.",
  alternates: { canonical: "/claude" },
};

/**
 * Public setup page for the Claude connector (CLAUDE.md §46), and the
 * documentation URL a directory listing needs. Public (session.ts
 * PUBLIC_PATHS); reads and writes nothing. The address shown is the host the
 * page was served on (connectorOrigin), because the apex domain redirects to
 * www and Claude's connector check refuses a redirect.
 */
export default async function ClaudePage() {
  const host = (await headers()).get("host");
  return <ClaudeConnectorView url={`${connectorOrigin(host, siteUrl())}${MCP_PATH}`} />;
}
