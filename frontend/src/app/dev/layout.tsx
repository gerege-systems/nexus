import { headers } from "next/headers";
import { notFound } from "next/navigation";

import DeveloperConsole from "@/components/dev/DeveloperConsole";
import DeveloperDictionary from "@/shared/i18n/apps/DeveloperDictionary";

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

  return (
    <div className="cp-root min-h-dvh">
      <DeveloperDictionary>
        <DeveloperConsole>{children}</DeveloperConsole>
      </DeveloperDictionary>
    </div>
  );
}

function stripPort(host: string): string {
  const colon = host.lastIndexOf(":");
  return colon > -1 && !host.slice(colon).includes("]") ? host.slice(0, colon) : host;
}
