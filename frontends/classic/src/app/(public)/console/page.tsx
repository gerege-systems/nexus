import ConsolePage from "@/features/site/console/console-page";

import SiteShell from "@/features/site/site-shell";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  return { title: `${brandFromEnv().name} — Консол` };
}

export default function Page() {
  return (
    <SiteShell>
      <ConsolePage />
    </SiteShell>
  );
}
