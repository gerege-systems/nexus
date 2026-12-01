"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/spinner";

import { useI18n } from "@/shared/i18n";
import { ANY_ORG, withOrgId, withoutOrgId } from "@/shared/org-path";
import { useAccess } from "@/shell/access";
import { useTenants } from "@/shell/tenant-choices";
import { organisationScreensVisible } from "@/shell/workspace-kind.mjs";

/**
 * The organisation an /org/<slug>/… address names, against the one the session stands in (docs/PORTALS.md,
 * step 7). The same: the screen. None (ANY_ORG, an address that came without one) or its id (a link from
 * before addresses were slugs): the session's slug is put in, the rest of the address kept. Another — a link from a mail, a notification, a colleague — the screen
 * offers to move there and does not move on its own: the frame is the session's (rule 2), and whether the
 * person may go in is the server's to say (rule 4) — a refusal reads the same for an organisation that is not
 * theirs and one that does not exist.
 */
export function OrgAddress({ org, children }: { org: string; children: React.ReactNode }) {
  const { t } = useI18n();
  const { ready, me } = useAccess();
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const inOrganisation = organisationScreensVisible(me?.workspace_kind);
  const here = inOrganisation ? (me?.tenant_slug ?? "") : "";
  const named = org === ANY_ORG ? "" : decodeURIComponent(org);
  // The session's own organisation named by its id is the same one: its address goes in.
  const wanted = inOrganisation && named === me?.tenant_id ? "" : named;
  const { tenants, switching, failed, switchTo } = useTenants(ready && !!wanted && wanted !== here);

  useEffect(() => {
    if (ready && !wanted && here) router.replace(withOrgId(here, withoutOrgId(pathname)) + window.location.search + window.location.hash);
  }, [ready, wanted, here, pathname, router]);

  if (!ready) return <Spinner />;
  // No organisation named, and none to put in: the group's layout (OrganisationOnly) asks for one.
  if (!wanted) return here ? <Spinner /> : <>{children}</>;
  if (wanted === here) return <>{children}</>;
  return (
    <ErrorState
      variant="403"
      headingLevel={2}
      title={t("web.org_link.title")}
      description={t("web.org_link.body")}
      action={
        <div className="flex flex-col gap-2">
          <Button
            disabled={switching}
            onClick={() => switchTo(tenants?.find((option) => option.slug === wanted || option.id === wanted)?.id ?? wanted, true)}
          >
            <Building2 aria-hidden /> {t("web.org_link.switch")}
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">{t("web.org_link.stay")}</Link>
          </Button>
          {failed !== "" && (
            <p role="alert" className="text-xs text-danger-text">
              {t("web.org_link.denied")}
            </p>
          )}
        </div>
      }
    />
  );
}
