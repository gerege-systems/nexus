import { redirect } from "next/navigation";

import HomePage from "@/features/site/home/home-page";
import SiteShell from "@/features/site/site-shell";
import { siteStateOnServer } from "@/shared/setup";

// Asked per request: whether the console has opened the site is run-time state.
export const dynamic = "force-dynamic";

// The public front page. Until the console opens the site nobody can sign in,
// so /opening says so instead.
export default async function LandingPage() {
  if ((await siteStateOnServer()) !== "open") redirect("/opening");
  return (
    <SiteShell store>
      <HomePage />
    </SiteShell>
  );
}
