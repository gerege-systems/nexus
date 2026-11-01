import SubsystemsPage from "@/features/site/subsystems/subsystems-page";

import SiteShell from "@/features/site/site-shell";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  return { title: `${brandFromEnv().name} — Дэд системүүд` };
}

export default function Page() {
  return (
    <SiteShell>
      <SubsystemsPage />
    </SiteShell>
  );
}
