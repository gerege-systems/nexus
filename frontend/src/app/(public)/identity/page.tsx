import IdentityPage from "@/features/site/identity/identity-page";

import SiteShell from "@/features/site/site-shell";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  return { title: `${brandFromEnv().name} — Танилт` };
}

export default function Page() {
  return (
    <SiteShell>
      <IdentityPage />
    </SiteShell>
  );
}
