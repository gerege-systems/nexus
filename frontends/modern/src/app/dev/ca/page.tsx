"use client";

import { FileText } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { formatDay, formatMoment } from "@/shared/datetime";
import { request } from "@/shared/api/client";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import {
  Chips,
  DevPage,
  DevSide,
  Label,
  Notice,
  Panel,
  PrimaryButton,
  SideAction,
  SideInfo,
  SideTitle,
  Table,
  type Tone,
} from "@/features/dev/dev-kit";

type Receipt = {
  id: string;
  ca_application_id: string;
  org_name: string;
  purpose: string;
  status: string;
  created_at: string;
  review_note?: string;
  reviewed_at?: string | null;
};

const EMPTY = {
  org_name: "",
  org_register: "",
  contact_name: "",
  contact_email: "",
  contact_phone: "",
  website: "",
  purpose: "AUTH",
  callback_hosts: "",
  cert_subject: "",
  note: "",
};

const TONE: Record<string, Tone> = { PENDING: "amber", APPROVED: "green", REJECTED: "red" };

export default function CAApplicationPage() {
  const { t } = useI18n();
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [rows, setRows] = useState<Receipt[]>([]);
  const [picked, setPicked] = useState("");

  const load = useCallback(() => {
    request<Receipt[]>("/me/rp-applications")
      .then(setRows)
      .catch((e: Error) => setError(describeError(e, t)));
  }, [t]);
  useEffect(load, [load]);

  const field = (key: keyof typeof EMPTY, label: string, extra: React.ComponentProps<typeof Input> = {}) => (
    <Field className="mt-3">
      <FieldLabel htmlFor={`ca-${key}`}>{label}</FieldLabel>
      <Input id={`ca-${key}`} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} {...extra} />
    </Field>
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSent("");
    try {
      const receipt = await request<Receipt>("/me/rp-applications", { method: "POST", body: JSON.stringify(form) });
      setSent(receipt.ca_application_id);
      setForm(EMPTY);
      setPicked(receipt.id);
      load();
    } catch (e) {
      setError(describeError(e, t));
    } finally {
      setBusy(false);
    }
  }

  const status = (s: string) => (s in TONE ? t(`developer.ca.status.${s}`) : s);
  const sel = rows.find((r) => r.id === picked);

  return (
    <DevPage path="/dev/ca" title={t("developer.ca.title")} sub={t("developer.ca.lead")}>
      {error && <Notice tone="danger">{error}</Notice>}
      {sent && <Notice tone="success">{t("developer.ca.sent", { id: sent })}</Notice>}

      <Label>{t("developer.ca.form")}</Label>
      <Panel>
        <form onSubmit={submit}>
          <div className="grid gap-x-4 sm:grid-cols-2">
            {field("org_name", t("developer.ca.org_name"), { required: true })}
            {field("org_register", t("developer.ca.org_register"), { required: true })}
            {field("contact_name", t("developer.ca.contact_name"), { required: true })}
            {field("contact_email", t("developer.ca.contact_email"), { required: true, type: "email" })}
            {field("contact_phone", t("developer.ca.contact_phone"), { type: "tel" })}
            {field("website", t("developer.ca.website"), { type: "url", placeholder: "https://" })}
            {field("callback_hosts", t("developer.ca.callback_hosts"), { placeholder: "app.example.mn, myapp://" })}
            {field("cert_subject", t("developer.ca.cert_subject"), { placeholder: "CN=..., O=..., C=MN" })}
            {field("note", t("developer.ca.note"))}
          </div>
          <div className="mt-4 text-sm font-semibold">{t("developer.ca.purpose")}</div>
          <Chips
            options={[
              { id: "AUTH", label: t("developer.ca.purpose_auth") },
              { id: "SIGN", label: t("developer.ca.purpose_sign") },
              { id: "AUTH,SIGN", label: t("developer.ca.purpose_both") },
            ]}
            value={[form.purpose]}
            onToggle={(purpose) => setForm({ ...form, purpose })}
          />
          <PrimaryButton type="submit" disabled={busy} className="mt-4 w-full sm:w-auto sm:min-w-[200px]">
            {t("developer.ca.submit")}
          </PrimaryButton>
        </form>
      </Panel>

      <Label>
        {t("developer.ca.mine")} · {rows.length}
      </Label>
      <Table
        cols={[t("developer.ca.col_ref_org"), t("developer.ca.col_purpose"), t("developer.ca.col_date"), t("developer.ca.col_status")]}
        rows={rows.map((r) => ({
          id: r.id,
          title: r.ca_application_id,
          sub: r.status === "REJECTED" && r.review_note ? `${r.org_name} · ${r.review_note}` : r.org_name,
          mark: <FileText className="size-4" aria-hidden />,
          tone: TONE[r.status] ?? "amber",
          c2: r.purpose,
          c3: formatDay(r.created_at),
          pill: { tone: TONE[r.status] ?? "amber", label: status(r.status) },
        }))}
        picked={picked}
        onPick={setPicked}
        empty={t("developer.ca.empty")}
      />

      <DevSide>
        {sel ? (
          <>
            <SideTitle title={sel.ca_application_id} sub={sel.org_name} />
            <SideInfo
              rows={[
                [t("developer.ca.col_purpose"), sel.purpose],
                [t("developer.ca.col_status"), status(sel.status)],
                [t("developer.ca.col_date"), formatMoment(sel.created_at)],
                ...(sel.reviewed_at ? [[t("developer.ca.reviewed_at"), formatMoment(sel.reviewed_at)] as [string, string]] : []),
                ...(sel.review_note ? [[t("developer.ca.review_note"), sel.review_note] as [string, string]] : []),
              ]}
            />
          </>
        ) : (
          <>
            <SideTitle title={t("developer.ca.side_title")} sub={t("developer.ca.side_sub")} />
            <SideInfo
              rows={[
                ["AUTH", t("developer.ca.side_auth")],
                ["SIGN", t("developer.ca.side_sign")],
                ["App2App", t("developer.ca.side_app2app")],
                ["mTLS", t("developer.ca.side_mtls")],
              ]}
            />
            <SideAction href="/dev/docs">{t("developer.ca.read_docs")}</SideAction>
          </>
        )}
      </DevSide>
    </DevPage>
  );
}
