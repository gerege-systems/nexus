"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// One detail's row (./summary-row): its label and whether it is filled in, on one line; pressed, its value
// with how it is vouched for, and how it is changed — edited when it is filled in here, proven by a code
// (phone, email), or read only where it lives elsewhere (e-ID).

import { useState } from "react";
import { useEditFromLink } from "./edit-link";
import { BadgeCheck, Trash2 } from "lucide-react";

import { Badge, Button, Input, Select, SelectContent, SelectItem, SelectTrigger, Textarea } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { detailsApi, labelOf, ORG_RECORD, type Field, type Value } from "./api";
import { SummaryRow } from "./summary-row";
import type { Verifying } from "./verify-dialog";

const INPUT: Partial<Record<Field["kind"], string>> = { date: "date", email: "email", phone: "tel", number: "number", url: "url" };

/** The person's phone and email, proven by a code right here. */
const VERIFIED_HERE = ["person.phone", "person.email", "org.email"];

export function DetailRow({
  field: f,
  value: v,
  entry,
  canEdit,
  onSaved,
  onVerify,
}: {
  field: Field;
  value: Pick<Value, "value" | "verified"> | undefined;
  /** Which entry of a repeatable detail this row edits (1 otherwise). */
  entry: number;
  canEdit: boolean;
  onSaved: (code: string, value: string) => void;
  onVerify: (which: Verifying) => void;
}) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const label = labelOf(f, locale);
  // Filled in here, or the organisation's own record: both are edited on this row, nowhere else.
  // What e-ID vouched for (a person's identity, an organisation's legal name and register) stays as it came.
  const editable = canEdit && !VERIFIED_HERE.includes(f.code) && (f.source === "self" || (f.code in ORG_RECORD && !v?.verified));
  // Asked for by a link (?edit=<code>): its editor opens, a phone or email its proof.
  useEditFromLink([f.code], () => {
    if (!canEdit) return;
    if (VERIFIED_HERE.includes(f.code)) return onVerify(f.code as Verifying);
    setDraft(v?.value ?? "");
    setOpen(true);
  });

  const save = async () => {
    setBusy(true);
    setFailure("");
    try {
      await detailsApi.set(f.code, draft.trim(), entry);
      onSaved(f.code, draft.trim());
      setOpen(false);
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setBusy(true);
    setFailure("");
    try {
      await detailsApi.set(f.code, "", entry);
      onSaved(f.code, "");
      setOpen(false);
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SummaryRow
      label={label}
      filled={!!v?.value}
      verified={!!v?.verified}
      sensitive={f.sensitive}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Opened, what can be changed is ready to type into.
        setDraft(v?.value ?? "");
        setFailure("");
      }}
    >
      {editable ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {f.kind === "select" ? (
            <Select value={draft} onValueChange={setDraft}>
              <SelectTrigger aria-label={label} />
              <SelectContent>
                {f.options.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : f.kind === "textarea" ? (
            <Textarea aria-label={label} value={draft} maxLength={1000} rows={4} onChange={(e) => setDraft(e.target.value)} autoFocus />
          ) : (
            <Input
              aria-label={label}
              type={INPUT[f.kind] ?? "text"}
              value={draft}
              maxLength={1000}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
            />
          )}
          {failure ? <span className="text-xs text-danger">{failure}</span> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={busy}>
              {t("details.action.save")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t("details.action.cancel")}
            </Button>
            {/* Everything but e-ID's (and an organisation's name) can go. */}
            {f.code !== "org.name" && v?.value ? (
              <Button type="button" variant="ghost" className="ms-auto text-danger" disabled={busy} onClick={() => void clear()}>
                <Trash2 aria-hidden className="size-4" />
                {t("details.action.delete")}
              </Button>
            ) : null}
          </div>
        </form>
      ) : (
        <>
          <p className={v?.value ? "m-0 text-sm whitespace-pre-line text-foreground" : "m-0 text-sm text-subtle"}>
            {v?.value || t("details.empty")}
          </p>
          {v?.verified ? (
            <Badge tone="success" className="self-start">
              <BadgeCheck aria-hidden className="size-3" />
              {t(f.source === "eid" ? "details.category.eid" : "details.verified")}
            </Badge>
          ) : null}
          {/* The phone and email are proven by a code (./verify-dialog). */}
          {VERIFIED_HERE.includes(f.code) && canEdit ? (
            <Button
              className="self-start"
              variant={v?.verified ? "outline" : "primary"}
              onClick={() => {
                setOpen(false);
                onVerify(f.code as Verifying);
              }}
            >
              {t(v?.verified ? "details.action.change" : "details.action.verify")}
            </Button>
          ) : null}
        </>
      )}
    </SummaryRow>
  );
}
