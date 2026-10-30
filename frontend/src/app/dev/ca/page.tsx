"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileSignature } from "lucide-react";

import { formatMoment } from "@/shared/datetime";
import { request } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@gerege-systems/ui";
import type { InputProps } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";

type Receipt = { id: string; ca_application_id: string; org_name: string; purpose: string; status: string; created_at: string; review_note?: string; reviewed_at?: string | null };

const EMPTY = { org_name: "", org_register: "", contact_name: "", contact_email: "", contact_phone: "", website: "", purpose: "AUTH", callback_hosts: "", cert_subject: "", note: "" };

export default function CAApplicationPage() {
  const { t } = useI18n();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [rows, setRows] = useState<Receipt[]>([]);

  const load = useCallback(() => {
    request<Receipt[]>("/me/rp-applications").then(setRows).catch((e: Error) => setError(describeError(e, t)));
  }, [t]);
  useEffect(load, [load]);

  const field = (key: keyof typeof EMPTY, label: string, extra: Partial<InputProps> = {}) => (
    <Input
      label={label}
      value={form[key]}
      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
      {...extra}
    />
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setSent("");
    try {
      const receipt = await request<Receipt>("/me/rp-applications", { method: "POST", body: JSON.stringify(form) });
      setSent(receipt.ca_application_id);
      setForm(EMPTY);
      load();
    } catch (e) {
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  }

  const tone = (status: string) => (/APPROV/i.test(status) ? "success" : /REJECT|DECLIN/i.test(status) ? "danger" : "warning");

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-lg bg-accent-soft text-accent grid place-content-center shrink-0"><FileSignature className="w-5 h-5" /></span>
        <div>
          <h1 className="text-xl font-semibold text-foreground">{t("developer.ca.title")}</h1>
          <p className="text-sm text-muted mt-1 max-w-2xl">{t("developer.ca.lead")}</p>
        </div>
      </header>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("developer.section.ca")}</h2>
        </CardHeader>
        <form onSubmit={submit} className="p-4 grid gap-4 sm:grid-cols-2">
          {field("org_name", t("developer.ca.org_name"), { required: true })}
          {field("org_register", t("developer.ca.org_register"), { required: true })}
          {field("contact_name", t("developer.ca.contact_name"), { required: true })}
          {field("contact_email", t("developer.ca.contact_email"), { required: true, type: "email" })}
          {field("contact_phone", t("developer.ca.contact_phone"))}
          {field("website", t("developer.ca.website"), { type: "url", placeholder: "https://" })}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ca-purpose" className="text-sm font-medium text-foreground">{t("developer.ca.purpose")}</label>
            <Select value={form.purpose} onValueChange={(purpose) => setForm({ ...form, purpose })}>
              <SelectTrigger id="ca-purpose" />
              <SelectContent>
                <SelectItem value="AUTH">{t("developer.ca.purpose_auth")}</SelectItem>
                <SelectItem value="SIGN">{t("developer.ca.purpose_sign")}</SelectItem>
                <SelectItem value="AUTH,SIGN">{t("developer.ca.purpose_both")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {field("callback_hosts", t("developer.ca.callback_hosts"), { placeholder: "app.example.mn, myapp://" })}
          {field("cert_subject", t("developer.ca.cert_subject"), { placeholder: "CN=..., O=..., C=MN" })}
          {field("note", t("developer.ca.note"))}
          <div className="sm:col-span-2 flex items-center gap-4">
            <Button type="submit" loading={busy}>{t("developer.ca.submit")}</Button>
            {sent && <span className="text-sm text-success">{t("developer.ca.sent", { id: sent })}</span>}
            {error && <span className="text-sm text-danger">{error}</span>}
          </div>
        </form>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("developer.ca.mine")}</h2>
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("developer.ca.col_ref")}</TableHead>
              <TableHead>{t("developer.ca.col_org")}</TableHead>
              <TableHead>{t("developer.ca.col_purpose")}</TableHead>
              <TableHead>{t("developer.ca.col_status")}</TableHead>
              <TableHead>{t("developer.ca.col_date")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <code className="text-xs">{row.ca_application_id}</code>
                </TableCell>
                <TableCell>
                  {row.org_name}
                </TableCell>
                <TableCell>
                  {row.purpose}
                </TableCell>
                <TableCell>
                  <Badge tone={tone(row.status)}>{row.status}</Badge>
                  {row.status === "REJECTED" && row.review_note && (
                    <span className="block text-xs text-muted mt-1">{row.review_note}</span>
                  )}
                </TableCell>
                <TableCell>
                  {formatMoment(row.created_at)}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-foreground-muted">
                  {t("developer.ca.empty")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
