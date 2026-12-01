"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Хадгалах сан»: each connected Drive with its files (the drive.file grant: what this platform put there), to open,
// download or add to — the lower half of «Холболт ба файл» (./connections), under the accounts it reads.

import { HardDrive } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/shared/i18n";
import type { Integration } from "./api";
import { DriveFilesPanel } from "./drive-files-dialog";

export function StorageSection({ list }: { list: Integration[] | null }) {
  const { t } = useI18n();
  const drives = (list ?? []).filter((i) => i.provider === "google_drive" && i.connected && i.status === "ACTIVE");
  return (
    <section aria-label={t("storage.title")} className="flex flex-col gap-3 pt-3">
      <header>
        <h2 className="m-0 text-[length:var(--t-20)] font-extrabold text-foreground">{t("storage.title")}</h2>
        <p className="m-0 mt-1 text-[length:var(--t-14)] text-muted-foreground">{t("storage.subtitle")}</p>
      </header>
      {list === null ? <Skeleton variant="card" className="h-48" /> : null}
      {list && drives.length === 0 ? (
        <EmptyState
          className="rounded-[var(--r-card)] border border-dashed border-line"
          title={t("storage.empty")}
          description={t("storage.connect")}
        />
      ) : null}
      {drives.map((drive) => (
        <div key={drive.id} className="flex min-w-0 flex-col gap-4 rounded-[var(--r-card)] border border-line bg-surface p-4 sm:p-5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <HardDrive aria-hidden className="size-5 text-primary" />
            <b className="text-foreground">{drive.name}</b>
            {drive.account_label ? <span className="truncate text-sm text-muted-foreground">· {drive.account_label}</span> : null}
          </div>
          <DriveFilesPanel integrationID={drive.id} />
        </div>
      ))}
    </section>
  );
}
