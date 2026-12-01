"use client";

/**
 * The organisation's door: one fixed QR that opens /join/<slug>, and the form
 * a person fills there beside what e-ID already says (migration 00153). The QR
 * never changes — it is the organisation's address — so it can be printed on a
 * wall; what it asks can change behind it.
 */

import { useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Copy, Download, Plus, Save, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api } from "@/shell/api";
import type { JoinField } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { request } from "@/shared/api/request";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { BoardSide, useBoardSide } from "@/shared/board-side";

const QRCodeCanvas = dynamic(() => import("qrcode.react").then((m) => m.QRCodeCanvas), { ssr: false });

const TYPES: JoinField["type"][] = ["text", "textarea", "phone", "email", "date", "number", "select"];

export function JoinDoor({
  slug,
  name,
  fields: saved,
  policy: savedPolicy,
  canManage,
}: {
  slug: string;
  name: string;
  fields: JoinField[];
  policy: string;
  canManage: boolean;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  const [fields, setFields] = useState<JoinField[]>(saved);
  // Whether a request waits for an administrator or lets the person in at once
  // (join_policy, migration 00104) — decided here, beside the QR it governs.
  const [policy, setPolicy] = useState(savedPolicy || "on_request");
  // A person's profile details a question may be filled in from (migration 00205, shared/profile-prefill).
  const details = useResource(
    async () =>
      (
        await request<{ fields: { code: string; party: string; label_mn: string; label_en: string }[] }>("/profile-details/catalog")
      ).fields.filter((f) => f.party === "person"),
    { initial: [] as { code: string; label_mn: string; label_en: string }[] },
  );
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const qr = useRef<HTMLDivElement>(null);
  const slot = useBoardSide();

  useEffect(() => setOrigin(window.location.origin), []);

  const link = `${origin}/join/${slug}`;
  const patch = (i: number, change: Partial<JoinField>) => setFields((fs) => fs.map((f, j) => (j === i ? { ...f, ...change } : f)));

  async function save() {
    setBusy(true);
    setNote(null);
    try {
      await api.updateJoinForm(
        fields.map((f) => ({ ...f, label: f.label.trim(), options: f.type === "select" ? f.options : undefined })),
        policy,
      );
      setNote({ type: "success", text: t("join.message.form_saved") });
    } catch (err) {
      setNote({ type: "error", text: describeError(err, t, t("base.message.error")) });
    } finally {
      setBusy(false);
    }
  }

  function download() {
    const canvas = qr.current?.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${slug}-join-qr.png`;
    a.click();
  }

  // On a computer the QR, its link and what to do with them are the right panel's (shared/board-side): the
  // work area keeps what the door asks.
  const qrBlock = (
    <div className={cn("flex flex-col gap-4", !slot && "sm:flex-row sm:items-center")}>
      <div ref={qr} className="w-fit rounded-xl bg-white p-3" aria-label={name}>
        {origin && <QRCodeCanvas value={link} size={176} marginSize={1} />}
      </div>
      <div className="min-w-0 space-y-2">
        <p className="break-all font-mono text-sm text-foreground">{link}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            leadingIcon={<Copy />}
            onClick={() =>
              void navigator.clipboard.writeText(link).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              })
            }
          >
            {copied ? t("join.message.copied") : t("join.action.copy_link")}
          </Button>
          <Button size="sm" variant="outline" leadingIcon={<Download />} onClick={download}>
            {t("join.action.download_qr")}
          </Button>
        </div>
      </div>
    </div>
  );
  return (
    <Card asChild padding="none" className="p-5 space-y-5">
      <section>
        <div>
          <h2 className="font-semibold text-foreground">{t("join.view.door_title")}</h2>
          <p className="text-xs text-muted">{t("join.view.door_hint")}</p>
        </div>

        {slot ? (
          <BoardSide title={t("join.side.qr")} sub={t("join.side.qr_sub")}>
            {qrBlock}
          </BoardSide>
        ) : (
          qrBlock
        )}

        <Field className="max-w-md">
          <FieldLabel htmlFor={`${id}-policy`}>{t("join.field.approval")}</FieldLabel>
          <Combobox
            id={`${id}-policy`}
            value={policy}
            disabled={!canManage}
            onChange={(v) => setPolicy(v ?? policy)}
            options={[
              { value: "on_request", label: t("core.state.join_on_request") },
              { value: "open", label: t("core.state.join_open") },
              { value: "closed", label: t("core.state.join_closed") },
            ]}
          />
          {/* What opening the door gives: membership is not empty — every new
              member gets the platform's «user» role and reads what it allows. */}
          {policy !== "on_request" && (
            <Alert variant="info" className="text-xs">
              {t(policy === "open" ? "core.message.join_open_note" : "core.message.join_closed_note")}
            </Alert>
          )}
        </Field>

        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t("join.view.form_title")}</h3>
            <p className="text-xs text-muted">{t("join.view.form_hint")}</p>
          </div>
          {fields.length === 0 && <p className="text-sm text-muted">{t("join.message.no_fields")}</p>}
          {fields.map((f, i) => (
            <FieldSet
              key={i}
              className="grid gap-2 border-t border-line pt-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto_auto] sm:items-end"
            >
              <FieldLegend className="sr-only">{f.label || t("join.field.label")}</FieldLegend>
              <Field>
                <FieldLabel htmlFor={`${id}-${i}-label`}>{t("join.field.label")}</FieldLabel>
                <Input
                  id={`${id}-${i}-label`}
                  value={f.label}
                  maxLength={100}
                  disabled={!canManage}
                  onChange={(e) => patch(i, { label: e.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-${i}-type`}>{t("join.field.type")}</FieldLabel>
                <Combobox
                  id={`${id}-${i}-type`}
                  value={f.type}
                  disabled={!canManage}
                  onChange={(v) => v && patch(i, { type: v as JoinField["type"] })}
                  options={TYPES.map((type) => ({ value: type, label: t(`join.type.${type}`) }))}
                />
              </Field>
              <Field orientation="horizontal" className="pb-2">
                <Checkbox
                  id={`${id}-${i}-required`}
                  checked={f.required}
                  disabled={!canManage}
                  onCheckedChange={(checked) => patch(i, { required: checked === true })}
                />
                <FieldLabel htmlFor={`${id}-${i}-required`}>{t("join.field.required")}</FieldLabel>
              </Field>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={t("base.action.delete")}
                disabled={!canManage}
                onClick={() => setFields((fs) => fs.filter((_, j) => j !== i))}
              >
                <Trash2 />
              </Button>
              <Field className="sm:col-span-4">
                <FieldLabel htmlFor={`${id}-${i}-prefill`}>{t("details.join.prefill")}</FieldLabel>
                <Combobox
                  id={`${id}-${i}-prefill`}
                  value={f.code || "-"}
                  disabled={!canManage}
                  onChange={(v) => patch(i, { code: !v || v === "-" ? undefined : v })}
                  options={[
                    { value: "-", label: t("details.join.none") },
                    ...details.data.map((d) => ({ value: d.code, label: locale === "en" ? d.label_en : d.label_mn })),
                  ]}
                />
              </Field>
              {f.type === "select" && (
                <Field className="sm:col-span-4">
                  <FieldLabel htmlFor={`${id}-${i}-options`}>{t("join.field.options")}</FieldLabel>
                  <Input
                    id={`${id}-${i}-options`}
                    value={(f.options || []).join(", ")}
                    disabled={!canManage}
                    onChange={(e) => patch(i, { options: e.target.value.split(",").map((o) => o.trim()) })}
                  />
                </Field>
              )}
            </FieldSet>
          ))}
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                leadingIcon={<Plus />}
                disabled={fields.length >= 20}
                onClick={() => setFields((fs) => [...fs, { key: "", label: "", type: "text", required: false }])}
              >
                {t("join.action.add_field")}
              </Button>
              <Button type="button" size="sm" loading={busy} leadingIcon={<Save />} onClick={() => void save()}>
                {t("join.action.save_door")}
              </Button>
            </div>
          )}
          {note && <Alert variant={note.type === "success" ? "success" : "danger"}>{note.text}</Alert>}
        </div>
      </section>
    </Card>
  );
}
