"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Файлын сан»: each connected Drive with its files (the drive.file grant: what this platform put there),
// to open, download or add to. Connecting one is «Холболт»'s (./connections).

import Link from "next/link";
import { HardDrive } from "lucide-react";

import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { AdminOnly } from "@/shell/permissions";
import { ScreenTitle } from "@/shell/page-header";
import { integrationsApi, type Integration } from "./api";
import { useMayConnect } from "./connections";
import { DriveFilesPanel } from "./drive-files-dialog";
import { BoardSide, SideFacts, SideNote } from "@/shared/board-side";

export function Storage({ connections }: { connections: string }) {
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
          {list.data === null ? <Skeleton variant="card" className="h-48" /> : null}
          {list.data && drives.length === 0 ? (
            <EmptyState
              title={t("storage.empty")}
              description={
                <Link href={connections} className="font-semibold text-accent hover:underline">
                  {t("storage.connect")}
                </Link>
              }
            />
          ) : null}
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
      <BoardSide title={t("storage.title")} sub={t("board.side.glance")}>
        <SideFacts rows={[[t("board.side.drives"), list.data ? String(drives.length) : "…", list.data ? drives.length === 0 : false]]} />
        <SideNote>{t("board.side.storage_note")}</SideNote>
      </BoardSide>
    </div>
  );
}
