"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { useAccess } from "@/shell/access";
import { dashboardFor } from "@/shell/switch-landing";

/**
 * Where a sign-in with nowhere else to go lands: the dashboard of the workspace the session opened in —
 * the person's own, or the organisation they last worked in (backend auth.FirstTenantFor). /me/dashboard
 * would not do: a person's screen moves the session home (HomeOnly), undoing where it opened.
 */
export default function DashboardPage() {
  const { ready, me } = useAccess();
  const router = useRouter();
  useEffect(() => {
    if (ready) router.replace(me ? dashboardFor(me.workspace_kind, me.tenant_slug) : "/login?next=/dashboard");
  }, [ready, me, router]);
  return <Spinner />;
}
