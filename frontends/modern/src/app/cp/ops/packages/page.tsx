"use client";

/**
 * What the package-runner is running.
 *
 * Package apps arrive from the App Store and run in containers beside the
 * platform (docs/PACKAGES.md). Two things here are the operator's to decide:
 * whether a major update may go ahead, and whether a version that failed
 * should be tried again. Everything else the runner does on its own.
 */

import React, { useCallback, useEffect, useState } from "react";
import { Package as PackageIcon, RefreshCw } from "lucide-react";

import { cp, type PackageApp } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n } from "@/shared/i18n";

const tone: Record<PackageApp["status"], "success" | "warning" | "danger" | "neutral"> = {
  RUNNING: "success",
  HELD: "warning",
  PENDING: "neutral",
  FAILED: "danger",
  STOPPED: "neutral",
};

export default function Packages() {
  const { t } = useI18n();
  const [packages, setPackages] = useState<PackageApp[] | null>(null);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setPackages((await cp.packages()).packages);
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (action: (appID: string) => Promise<unknown>, appID: string) => {
    setBusy(true);
    try {
      await action(appID);
      await load();
    } catch (error) {
      setFailure(describeError(error, t));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
            <PackageIcon className="w-6 h-6 text-accent" />
            {t("cp.section.packages")}
          </h1>
          <p className="mt-1 text-sm text-muted">{t("cp.hint.packages")}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm text-foreground hover:bg-surface-hover disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />
        </button>
      </div>

      {failure && <p className="text-sm text-danger">{failure}</p>}

      <Card>
        {packages === null ? (
          <Skeleton className="h-24" />
        ) : packages.length === 0 ? (
          <p className="p-6 text-sm text-muted">{t("cp.packages.empty")}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("cp.packages.app")}</TableHead>
                <TableHead>{t("cp.packages.status")}</TableHead>
                <TableHead>{t("cp.packages.running")}</TableHead>
                <TableHead>{t("cp.packages.desired")}</TableHead>
                <TableHead>{t("cp.packages.error")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {packages.map((p) => (
                <TableRow key={p.app_id}>
                  <TableCell>
                    <div className="font-medium text-foreground">{p.slug}</div>
                    <div className="text-xs text-muted">{p.app_id}</div>
                  </TableCell>
                  <TableCell>
                    <Badge tone={tone[p.status]}>{p.status}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{p.running_version || "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{p.desired_version}</TableCell>
                  <TableCell className="max-w-sm text-xs text-muted break-words">{p.last_error || "—"}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    {p.status === "HELD" && (
                      <Button size="sm" disabled={busy} onClick={() => void decide(cp.approvePackage, p.app_id)}>
                        {t("cp.packages.approve")}
                      </Button>
                    )}
                    {p.failed_version && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void decide(cp.retryPackage, p.app_id)}>
                        {t("cp.packages.retry")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
