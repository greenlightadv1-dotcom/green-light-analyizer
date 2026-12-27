import type { Metadata } from "next";
import { ClaudeConnectorView } from "@/components/claude/ClaudeConnectorView";
import { siteUrl } from "@/lib/constants/site";

export const metadata: Metadata = {
  title: "Green Light for Claude · Green Light في Claude",
  description:
    "Add Green Light to Claude as a connector: analyze sponsorship offers, see your fair prices, follow your deals and plan content in your own style, read-only.",
  alternates: { canonical: "/claude" },
};

/**
 * Public setup page for the Claude connector (CLAUDE.md §44), and the
 * documentation URL a directory listing needs. Public (session.ts
 * PUBLIC_PATHS); reads and writes nothing.
 */
export default function ClaudePage() {
  return <ClaudeConnectorView url={`${siteUrl()}/mcp`} />;
}
