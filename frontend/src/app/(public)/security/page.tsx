import SecurityPage from "@/features/site/security/security-page";

import SiteShell from "@/features/site/site-shell";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  return { title: `${brandFromEnv().name} — Аюулгүй байдал` };
}

export default function Page() {
  return (
    <SiteShell>
      <SecurityPage />
    </SiteShell>
  );
}
