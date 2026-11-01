import ApplicationsPage from "@/features/site/applications/applications-page";

import SiteShell from "@/features/site/site-shell";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  return { title: `${brandFromEnv().name} — Аппууд` };
}

export default function Page() {
  return (
    <SiteShell>
      <ApplicationsPage />
    </SiteShell>
  );
}
