"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { MonitorHead, MonitorNotice } from "@/portals/admin/monitor/parts";
import { useOverview } from "@/portals/admin/dwh/use-overview";
import { cp } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { formatMoment, formatNumber } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

/** Each mart's last load, and a load now (a settings write: the API refuses other roles). */
export default function Loads() {
  const { t } = useI18n();
  const { overview, failure, reload } = useOverview();
  const [busy, setBusy] = useState(false);
  const [loadFailure, setLoadFailure] = useState("");

  async function loadNow() {
    setBusy(true);
    try {
      await cp.dwhLoad();
      setLoadFailure("");
      await reload();
    } catch (error) {
      setLoadFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <MonitorHead title={t("cp.dwh.data")} hint={t("cp.dwh.data_hint")} />
        </div>
        <Button variant="outline" onClick={() => void loadNow()} loading={busy} leadingIcon={<RefreshCw />}>
          {t("cp.dwh.reload")}
        </Button>
      </div>
      <MonitorNotice failure={failure || loadFailure} />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("cp.dwh.mart")}</TableHead>
            <TableHead>{t("cp.dwh.rows")}</TableHead>
            <TableHead>{t("cp.dwh.loaded_at")}</TableHead>
            <TableHead>{t("cp.dwh.took")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {overview?.loads.map((load) => (
            <TableRow key={load.mart}>
              <TableCell className="font-mono text-sm">dwh.{load.mart}</TableCell>
              <TableCell className="tabular-nums">{formatNumber(load.rows)}</TableCell>
              <TableCell>{formatMoment(load.loaded_at)}</TableCell>
              <TableCell className="tabular-nums">{load.took_ms} ms</TableCell>
            </TableRow>
          ))}
          {overview && overview.loads.length === 0 && (
            <TableRow>
              <TableCell colSpan={4} className="py-8 text-center text-foreground-muted">
                {t("cp.dwh.never_loaded")}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
