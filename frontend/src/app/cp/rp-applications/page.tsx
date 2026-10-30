"use client";

/**
 * Developers' applications to become an eID CA relying party.
 *
 * Filed from the developer site (/dev/ca, POST /api/v1/me/rp-applications);
 * decided here, once, with a note the developer reads beside the status.
 */

import React, { useCallback, useEffect, useState } from "react";

import { cp, type RPApplication } from "@/features/console/api";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from "@gerege-systems/ui";

type Decision = "APPROVED" | "REJECTED";
const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

export default function RPApplications() {
  const { t } = useI18n();
  const [status, setStatus] = useState<string>("PENDING");
  const [rows, setRows] = useState<RPApplication[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState("");
  const [deciding, setDeciding] = useState<{ row: RPApplication; decision: Decision } | null>(null);

  const load = useCallback(async () => {
    try {
      setRows((await cp.rpApplications(status === "all" ? "" : status)).applications);
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setLoaded(true);
    }
  }, [status, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const tone = (s: string) => (s === "APPROVED" ? "success" : s === "REJECTED" ? "danger" : "warning");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-semibold text-foreground">{t("cp.section.rp_applications")}</h1>
          <p className="text-sm text-muted mt-1 max-w-2xl">{t("cp.rp.lead")}</p>
        </div>
        <div className="w-48">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger aria-label={t("cp.field.status")} />
            <SelectContent>
              <SelectItem value="all">{t("cp.rp.status.all")}</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {t(`cp.rp.status.${s}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {failure && (
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {failure}
        </p>
      )}

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.section.rp_applications")}</h2>
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.rp.col_ref")}</TableHead>
              <TableHead>{t("cp.rp.col_org")}</TableHead>
              <TableHead>{t("cp.rp.col_contact")}</TableHead>
              <TableHead>{t("cp.rp.col_purpose")}</TableHead>
              <TableHead>{t("cp.rp.col_details")}</TableHead>
              <TableHead>{t("cp.field.status")}</TableHead>
              <TableHead>{t("cp.field.created")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <code className="text-xs">{row.ca_application_id}</code>
                </TableCell>
                <TableCell>
                  <strong className="text-foreground">{row.org_name}</strong>
                  <span className="block text-xs text-muted">{row.org_register}</span>
                  {row.website && <span className="block text-xs text-muted break-all">{row.website}</span>}
                </TableCell>
                <TableCell>
                  {row.contact_name}
                  <span className="block text-xs text-muted break-all">{row.contact_email}</span>
                  {row.contact_phone && <span className="block text-xs text-muted">{row.contact_phone}</span>}
                  {row.user_email && row.user_email !== row.contact_email && (
                    <span className="block text-xs text-muted break-all">{row.user_email}</span>
                  )}
                </TableCell>
                <TableCell>{row.purpose}</TableCell>
                <TableCell className="text-xs text-muted max-w-xs">
                  {row.callback_hosts && <span className="block break-all">{row.callback_hosts}</span>}
                  {row.cert_subject && <code className="block break-all">{row.cert_subject}</code>}
                  {row.note && <span className="block">{row.note}</span>}
                </TableCell>
                <TableCell>
                  <Badge tone={tone(row.status)}>{t(`cp.rp.status.${row.status}`)}</Badge>
                  {row.review_note && <span className="block text-xs text-muted mt-1">{row.review_note}</span>}
                </TableCell>
                <TableCell>{formatMoment(row.created_at)}</TableCell>
                <TableCell>
                  {row.status === "PENDING" && (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => setDeciding({ row, decision: "APPROVED" })}>
                        {t("cp.rp.approve")}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setDeciding({ row, decision: "REJECTED" })}>
                        {t("cp.rp.reject")}
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-foreground-muted">
                  {!loaded ? (
                    <span role="status" className="inline-flex items-center gap-2">
                      <Spinner size="sm" decorative />
                      {t("base.message.loading")}
                    </span>
                  ) : (
                    t("cp.rp.empty")
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {deciding && (
        <DecideDialog
          row={deciding.row}
          decision={deciding.decision}
          onClose={() => setDeciding(null)}
          onDone={() => {
            setDeciding(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function DecideDialog({
  row,
  decision,
  onClose,
  onDone,
}: {
  row: RPApplication;
  decision: Decision;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const title = t(decision === "APPROVED" ? "cp.rp.approve" : "cp.rp.reject");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.decideRPApplication(row.id, decision, note);
      onDone();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {title} — {row.ca_application_id}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-foreground">{row.org_name}</p>
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}
          <Textarea
            label={t("cp.rp.note")}
            rows={3}
            maxLength={2000}
            required={decision === "REJECTED"}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy} variant={decision === "REJECTED" ? "destructive" : "primary"}>
              {title}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
