import { DataDeletionPage } from "@/features/site/legal-page";
import SiteShell from "@/features/site/site-shell";
import { brandFromEnv } from "@/shell/brand-env";

export function generateMetadata() {
  return { title: `${brandFromEnv().name} — Мэдээлэл устгуулах` };
}

export default function Page() {
  return (
    <SiteShell>
      <DataDeletionPage />
    </SiteShell>
  );
}
