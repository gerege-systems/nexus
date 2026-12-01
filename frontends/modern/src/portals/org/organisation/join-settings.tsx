"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { QrCode } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { JoinDoor } from "@/portals/org/organisation/join-door";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import type { Organisation } from "@/shared/org-profile";
import { api } from "@/shell/api";
import { ScreenTitle } from "@/shell/page-header";
import { useAccess } from "@/shell/permissions";

/** «Элсэх QR ба маягт» (/org/settings/join): the organisation's door, an administrator's as its API is. */
export function JoinSettings() {
  const { t } = useI18n();
  const { isAdmin } = useAccess();
  const organisation = useResource(async () => (await api.getOrganisation()) as Organisation, {
    initial: null as Organisation | null,
  });
  const org = organisation.data;
  if (!isAdmin) return null;
  return (
    <div className="flex flex-col gap-4">
      <ScreenTitle icon={<QrCode />} title={t("join.view.door_title")} subtitle={t("join.view.door_sub")} />
      {org ? (
        <JoinDoor slug={org.slug} name={org.name} fields={org.join_fields || []} policy={org.join_policy || "on_request"} canManage />
      ) : (
        <Skeleton variant="card" className="h-64" />
      )}
    </div>
  );
}
