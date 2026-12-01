"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAccess } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";
import { OrganisationStore } from "@/features/store/organisation-store";

/**
 * /apps is an organisation's App Store, its business modules (an
 * administrator's). A person has no App Store: a link to /apps from a home
 * lands on the home's «Нүүр».
 */
export default function AppStorePage() {
  const { me } = useAccess();
  const router = useRouter();
  const home = !!me && isHome({ kind: me.workspace_kind });
  useEffect(() => {
    if (home) router.replace("/account/dashboard");
  }, [home, router]);
  if (!me || home) return null;
  return <OrganisationStore />;
}
