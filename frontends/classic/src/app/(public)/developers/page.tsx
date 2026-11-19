import DevelopersPage from "@/features/site/developers/developers-page";

import SiteShell from "@/features/site/site-shell";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  return { title: `${brandFromEnv().name} — Хөгжүүлэгчид` };
}

export default function Page() {
  return (
    <SiteShell>
      <DevelopersPage />
    </SiteShell>
  );
}
