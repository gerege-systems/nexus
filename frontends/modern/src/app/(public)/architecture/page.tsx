import ArchitecturePage from "@/features/site/architecture/architecture-page";

import SiteShell from "@/features/site/site-shell";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  return { title: `${brandFromEnv().name} — HLA архитектур` };
}

export default function Page() {
  return (
    <SiteShell>
      <ArchitecturePage />
    </SiteShell>
  );
}
