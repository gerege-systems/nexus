"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Файлын сан»: the workspace's files accounts and what is in them, on one screen — Google Drive, Dropbox
// and Meet connected or not (./connections), then each connected Drive with its files (the drive.file
// grant: what this platform put there), to open, download or add to. Token Hub is the assistant's
// (features/work/connectors).

import { HardDrive } from "lucide-react";

import { Card } from "@gerege-systems/ui";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { AdminOnly } from "@/shell/permissions";
import { ScreenTitle } from "@/shell/page-header";
import { integrationsApi, type Integration } from "./api";
import { Connections, useMayConnect } from "./connections";
import { DriveFilesPanel } from "./drive-files-dialog";

export function Storage() {
  const { t } = useI18n();
  const may = useMayConnect();
  const list = useResource(() => integrationsApi.getIntegrations(), { initial: null as Integration[] | null });
  const drives = (list.data ?? []).filter((i) => i.provider === "google_drive" && i.connected && i.status === "ACTIVE");

  return (
    <div className="flex flex-col gap-5">
      <ScreenTitle icon={<HardDrive />} title={t("storage.title")} subtitle={t("storage.subtitle")} />
      {may === false ? (
        <AdminOnly />
      ) : (
        <>
          <Connections providers={["google_drive", "dropbox", "google_meet"]} list={list.data} onChanged={() => void list.reload()} />
          {drives.map((drive) => (
            <Card key={drive.id} padding="none" className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <HardDrive aria-hidden className="size-5 text-accent" />
                <b className="text-foreground">{drive.name}</b>
                {drive.account_label ? <span className="truncate text-sm text-subtle">· {drive.account_label}</span> : null}
              </div>
              <DriveFilesPanel integrationID={drive.id} />
            </Card>
          ))}
        </>
      )}
    </div>
  );
}
