"use client";

// The reports screen's forms: one parameter of a report, and the dialog that schedules a report by email.

import { useId, useState, type FormEvent } from "react";

import { api, type ReportMetadata } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { keepTypedInput } from "@/shared/dialog";

export function ParamField({
  param,
  values,
  onChange,
  label,
}: {
  param: ReportMetadata["params"][number];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  label: (titles: Record<string, string> | undefined, fallback: string) => string;
}) {
  const { t } = useI18n();
  const fieldId = useId();
  const name = label(param.titles, param.key);

  if (param.kind === "date_range") {
    return (
      <FieldSet className="gap-0 sm:col-span-2">
        <FieldLegend variant="label">{name}</FieldLegend>
        <div className="flex items-center gap-2">
          <Field className="flex-1">
            <FieldLabel htmlFor={`${fieldId}-from`} className="sr-only">{`${name} — ${t("reports.field.from")}`}</FieldLabel>
            <Input
              id={`${fieldId}-from`}
              type="date"
              value={values[`${param.key}_from`] || ""}
              onChange={(e) => onChange(`${param.key}_from`, e.target.value)}
            />
          </Field>
          <span className="text-subtle" aria-hidden="true">
            —
          </span>
          <Field className="flex-1">
            <FieldLabel htmlFor={`${fieldId}-to`} className="sr-only">{`${name} — ${t("reports.field.to")}`}</FieldLabel>
            <Input
              id={`${fieldId}-to`}
              type="date"
              value={values[`${param.key}_to`] || ""}
              onChange={(e) => onChange(`${param.key}_to`, e.target.value)}
            />
          </Field>
        </div>
      </FieldSet>
    );
  }

  if (param.kind === "select" || param.kind === "uuid") {
    return (
      <Field>
        <FieldLabel htmlFor={fieldId}>{name}</FieldLabel>
        <Combobox
          id={fieldId}
          value={values[param.key] || null}
          onChange={(next) => onChange(param.key, next ?? "")}
          options={(param.options || []).map((option) => ({ value: option.value, label: label(option.titles, option.value) }))}
        />
      </Field>
    );
  }

  if (param.kind === "bool") {
    return (
      <Field orientation="horizontal" className="mt-6">
        <Checkbox
          id={fieldId}
          checked={values[param.key] === "true"}
          onCheckedChange={(checked) => onChange(param.key, String(checked === true))}
        />
        <FieldLabel htmlFor={fieldId}>{name}</FieldLabel>
      </Field>
    );
  }

  return (
    <Field>
      <FieldLabel htmlFor={fieldId}>{name}</FieldLabel>
      <Input id={fieldId} value={values[param.key] || ""} onChange={(e) => onChange(param.key, e.target.value)} />
    </Field>
  );
}

const FORMATS = [
  { value: "xlsx", label: "Excel (.xlsx)" },
  { value: "csv", label: "CSV" },
];

export function ScheduleModal({
  reportKey,
  reportTitle,
  values,
  onClose,
  onSaved,
}: {
  reportKey: string;
  reportTitle: string;
  values: Record<string, string>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [name, setName] = useState(reportTitle);
  const [cron, setCron] = useState("0 9 1 * *");
  const [format, setFormat] = useState<"xlsx" | "csv">("xlsx");
  const [recipients, setRecipients] = useState("");
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure("");
    try {
      await api.createReportSchedule({
        report_key: reportKey,
        name,
        params: values,
        cron,
        format,
        recipients: recipients
          .split(",")
          .map((address) => address.trim())
          .filter(Boolean),
      });
      onSaved();
    } catch (err) {
      setFailure(describeError(err, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open>
      <DialogContent {...keepTypedInput({ dismissible: false })} showClose={false} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("reports.action.schedule")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          {failure && (
            <Alert variant="danger" live>
              {failure}
            </Alert>
          )}

          <Field>
            <FieldLabel htmlFor={`${id}-name`}>{t("reports.field.schedule_name")}</FieldLabel>
            <Input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>

          <Field>
            <FieldLabel htmlFor={`${id}-cron`}>{t("reports.field.cron")}</FieldLabel>
            <Input id={`${id}-cron`} className="[&_input]:font-mono" value={cron} onChange={(e) => setCron(e.target.value)} required />
            <FieldDescription>{t("reports.hint.cron")}</FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor={`${id}-format`}>{t("reports.field.format")}</FieldLabel>
            <Combobox id={`${id}-format`} value={format} options={FORMATS} onChange={(next) => next && setFormat(next as "xlsx" | "csv")} />
          </Field>

          <Field>
            <FieldLabel htmlFor={`${id}-recipients`}>{t("reports.field.recipients")}</FieldLabel>
            <Input
              id={`${id}-recipients`}
              value={recipients}
              onChange={(e) => setRecipients(e.target.value)}
              placeholder="a@example.mn, b@example.mn"
              required
            />
            <FieldDescription>{t("reports.hint.recipients")}</FieldDescription>
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("base.action.cancel")}
            </Button>
            <Button type="submit" loading={saving}>
              {t("base.action.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
