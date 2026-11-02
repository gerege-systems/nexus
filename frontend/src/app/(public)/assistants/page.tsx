import McpLanding from "@/features/received/mcp-landing";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  return { title: `${brandFromEnv().name} — MCP: AI туслахаас Nexus руу` };
}

/** The MCP host's front page (MCP_HOST "/", proxy.ts): what AI assistants can do with Nexus, and how to connect them. */
export default function AssistantsPage() {
  return <McpLanding />;
}
