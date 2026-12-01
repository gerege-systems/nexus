"use client";

/**
 * Telling everybody something.
 *
 * An announcement appears as a banner above the tenant application's chrome,
 * for everybody or for one organisation, between two dates. It expires by
 * itself — which is the property that makes people willing to write them: a
 * notice that has to be taken down by hand is a notice nobody puts up on a
 * Friday.
 */

import React, { useCallback, useEffect, useId, useState } from "react";
import { Megaphone } from "lucide-react";

import { useAction } from "@/portals/admin/console/action";
import { cp, type Announcement } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { formatMoment } from "@/shared/datetime";
import { keepTypedInput } from "@/shared/dialog";

export default function Announcements() {
  const { t } = useI18n();
  const action = useAction();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [writing, setWriting] = useState(false);
  const [failure, setFailure] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      setAnnouncements((await cp.announcements()).announcements);
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setLoaded(true);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold text-foreground">{t("cp.section.announcements")}</h1>
        </div>
        <button
          type="button"
          onClick={() => setWriting(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-on-accent hover:brightness-105 max-md:h-12 max-md:w-full max-md:justify-center max-md:rounded-2xl max-md:font-bold"
        >
          <Megaphone className="w-4 h-4" />
          {t("cp.action.announce")}
        </button>
      </div>

      {failure && (
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {failure}
        </p>
      )}

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.section.announcements")}</h2>
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.title")}</TableHead>
              <TableHead>{t("cp.field.kind")}</TableHead>
              <TableHead>{t("cp.field.organisation")}</TableHead>
              <TableHead>{t("cp.field.until")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {announcements.map((announcement) => (
              <TableRow key={announcement.id}>
                <TableCell>
                  <strong className="text-foreground">{announcement.title}</strong>
                  {announcement.body && <span className="block text-xs text-muted">{announcement.body}</span>}
                </TableCell>
                <TableCell>
                  <Badge tone={announcement.kind === "maintenance" ? "danger" : announcement.kind === "warning" ? "warning" : "neutral"}>
                    {t(`cp.kind.${announcement.kind}`)}
                  </Badge>
                </TableCell>
                <TableCell>{announcement.tenant_id ?? t("cp.state.everyone")}</TableCell>
                <TableCell>{formatMoment(announcement.ends_at) || "—"}</TableCell>
                <TableCell>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      action.run({
                        title: t("cp.action.withdraw"),
                        detail: announcement.title,
                        perform: () => cp.withdraw(announcement.id),
                        onDone: load,
                      })
                    }
                  >
                    {t("cp.action.withdraw")}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {announcements.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-foreground-muted">
                  {!loaded ? (
                    <span role="status" className="inline-flex items-center gap-2">
                      <Spinner size="sm" decorative />
                      {t("base.message.loading")}
                    </span>
                  ) : (
                    t("cp.message.no_announcements")
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {writing && (
        <WriteDialog
          onClose={() => setWriting(false)}
          onPublished={() => {
            setWriting(false);
            void load();
          }}
        />
      )}
      {action.dialog}
    </div>
  );
}

function WriteDialog({ onClose, onPublished }: { onClose: () => void; onPublished: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<"info" | "warning" | "maintenance">("info");
  const [tenantID, setTenantID] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.announce({
        title,
        body,
        kind,
        // Empty means everybody. The field is an organisation's id rather than
        // a picker because this screen is reached from a list where the id is
        // already in the operator's clipboard.
        tenant_id: tenantID || null,
        ends_at: endsAt ? new Date(endsAt).toISOString() : null,
      });
      onPublished();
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
      <DialogContent {...keepTypedInput()} aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("cp.action.announce")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}

          <Field>
            <FieldLabel htmlFor={`${id}-title`}>{t("cp.field.title")}</FieldLabel>
            <Input id={`${id}-title`} required value={title} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-body`}>{t("cp.field.body")}</FieldLabel>
            <Textarea id={`${id}-body`} rows={3} value={body} onChange={(event) => setBody(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-kind`}>{t("cp.field.kind")}</FieldLabel>
            <Combobox
              id={`${id}-kind`}
              value={kind}
              onChange={(value) => value && setKind(value as typeof kind)}
              options={(["info", "warning", "maintenance"] as const).map((k) => ({ value: k, label: t(`cp.kind.${k}`) }))}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-organisation`}>{t("cp.field.organisation")}</FieldLabel>
            <Input
              id={`${id}-organisation`}
              value={tenantID}
              onChange={(event) => setTenantID(event.target.value)}
              placeholder={t("cp.state.everyone")}
              className="[&_input]:font-mono [&_input]:text-xs"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-until`}>{t("cp.field.until")}</FieldLabel>
            <Input id={`${id}-until`} type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} />
          </Field>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("cp.action.announce")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
