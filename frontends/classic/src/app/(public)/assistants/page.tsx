import McpLanding from "@/features/received/mcp-landing";
import { spokenName } from "@/shared/brand";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  const brand = brandFromEnv();
  return { title: `${brand.name} — MCP: AI туслахаас ${spokenName(brand)} руу` };
}

/** The MCP host's front page (MCP_HOST "/", proxy.ts): what AI assistants can do with Nexus, and how to connect them. */
export default function AssistantsPage() {
  return <McpLanding />;
}
