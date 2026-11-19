import { headers } from "next/headers";
import { notFound } from "next/navigation";

import DeveloperConsole from "@/features/dev/developer-console";
import DeveloperDictionary from "@/shared/i18n/apps/DeveloperDictionary";
import { stripPort } from "@/shell/control-plane-host.mjs";

/**
 * developer.gerege.mn. Gated by DEVELOPER_HOST exactly as /cp is by
 * CONTROL_PLANE_HOST: on any other host, and when unset in production, the
 * section does not exist.
 */
export default async function DeveloperLayout({ children }: { children: React.ReactNode }) {
  const configured = (process.env.DEVELOPER_HOST || "").trim().toLowerCase();
  const host = (await headers()).get("host")?.toLowerCase() ?? "";

  if (configured) {
    if (stripPort(host) !== stripPort(configured)) notFound();
  } else if (process.env.NODE_ENV === "production") {
    notFound();
  }

  // The documentation lives on the docs site (DOCS_HOST); without one, this site's own /dev/docs reference.
  const docsHost = (process.env.DOCS_HOST || "").trim();
  const docsBase = docsHost ? `https://${docsHost}` : "";
  const docs = docsHost ? `${docsBase}/docs/systems-developer` : "/dev/docs";

  return (
    <div className="cp-root min-h-dvh">
      <DeveloperDictionary>
        <DeveloperConsole docs={docs} docsBase={docsBase}>
          {children}
        </DeveloperConsole>
      </DeveloperDictionary>
    </div>
  );
}
