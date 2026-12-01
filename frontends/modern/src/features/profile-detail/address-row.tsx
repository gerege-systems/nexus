"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A category filled in as one (./details-form): the address — aimag, soum and bag picked from the statistics
// office's list, the street and the postal code — or the bank account — the bank picked from the licensed
// banks, the IBAN checked, the holder one's own name until changed. Everything changed is saved together.

import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { describeError } from "@/shared/api/error";
import { AdminUnitPicker, type Place } from "@/shared/admin-units";
import { useI18n } from "@/shared/i18n";
import { detailsApi, labelOf, type Field as DetailField } from "./api";

/** The codes the aimag-soum-bag picker stands for, a person's or an organisation's, in the order they are saved. */
export const placeCodes = (side: "person" | "org") => ({
  province: `${side}.address.province`,
  district: `${side}.address.district`,
  khoroo: `${side}.address.khoroo`,
  code: `${side}.address.admin_code`,
});

/** The details that hold an IBAN: checked before they are saved. */
export const IBAN_CODES = ["person.bank.account", "org.bank.iban"];

/** An IBAN as Mongolia's: MN, 18 digits, its check digits right (ISO 13616's mod 97); spaces aside. */
export function ibanOf(text: string): string | null {
  const v = text.replace(/\s+/g, "").toUpperCase();
  if (!/^MN\d{18}$/.test(v)) return null;
  let m = 0;
  for (const ch of (v.slice(4) + v.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))) m = (m * 10 + Number(ch)) % 97;
  return m === 1 ? v : null;
}

export interface Part {
  field: DetailField;
  value: string;
}

export function GroupEditor({
  side,
  place,
  parts,
  defaults = {},
  entry,
  canEdit,
  onSaved,
  onClose,
}: {
  /** With the aimag-soum-bag picker (an address), whose. */
  side?: "person" | "org";
  place?: Place;
  parts: Part[];
  /** What an empty part starts as (the holder: one's own name). */
  defaults?: Record<string, string>;
  entry: number;
  canEdit: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  const [where, setWhere] = useState<Place | undefined>(place);
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(parts.map((p) => [p.field.code, p.value || defaults[p.field.code] || ""])),
  );
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const badIban = parts.some((p) => IBAN_CODES.includes(p.field.code) && draft[p.field.code]?.trim() && !ibanOf(draft[p.field.code]!));

  // Every code whose value is not what is kept: the picker's four, then the parts.
  const changed = (): [string, string][] => {
    const out: [string, string][] = [];
    if (side && where && place) {
      const codes = placeCodes(side);
      for (const key of Object.keys(codes) as (keyof Place)[]) if (where[key] !== place[key]) out.push([codes[key], where[key]]);
    }
    for (const p of parts) {
      const typed = draft[p.field.code]?.trim() ?? "";
      const next = IBAN_CODES.includes(p.field.code) && typed ? (ibanOf(typed) ?? typed) : typed;
      if (next !== p.value) out.push([p.field.code, next]);
    }
    return out;
  };

  const save = async () => {
    setBusy(true);
    setFailure("");
    try {
      for (const [code, value] of changed()) await detailsApi.set(code, value, entry);
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  if (!canEdit) {
    const shown = [place?.province, place?.district, place?.khoroo, ...parts.map((p) => p.value)].filter(Boolean).join(", ");
    return <p className={shown ? "m-0 text-sm text-foreground" : "m-0 text-sm text-subtle"}>{shown || t("details.empty")}</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      {side && where ? <AdminUnitPicker value={where} onChange={setWhere} /> : null}
      {parts.map(({ field: f }) => {
        const label = labelOf(f, locale);
        const value = draft[f.code] ?? "";
        const set = (v: string) => setDraft((d) => ({ ...d, [f.code]: v }));
        const fieldId = `${id}-${f.code}`;
        if (f.kind === "select" && f.options.length) {
          return (
            <Field key={f.code}>
              <FieldLabel htmlFor={fieldId}>{label}</FieldLabel>
              <Combobox
                id={fieldId}
                value={value || null}
                onChange={(v) => set(v ?? value)}
                options={f.options.map((o) => ({ value: o, label: o }))}
              />
            </Field>
          );
        }
        const iban = IBAN_CODES.includes(f.code);
        const error = iban && value.trim() && !ibanOf(value) ? t("details.iban.invalid") : undefined;
        return (
          <Field key={f.code} data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor={fieldId}>{iban ? t("details.iban.label") : label}</FieldLabel>
            <Input
              id={fieldId}
              value={value}
              maxLength={1000}
              placeholder={iban ? "MN12 0005 0000 1234 5678" : undefined}
              autoCapitalize={iban ? "characters" : undefined}
              spellCheck={iban ? false : undefined}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${fieldId}-error` : undefined}
              onChange={(e) => set(e.target.value)}
            />
            <FieldError id={`${fieldId}-error`}>{error}</FieldError>
          </Field>
        );
      })}
      {failure ? <span className="text-xs text-danger">{failure}</span> : null}
      <div className="flex gap-2">
        <Button loading={busy} disabled={badIban || changed().length === 0} onClick={() => void save()}>
          {t("details.action.save")}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          {t("details.action.cancel")}
        </Button>
      </div>
    </div>
  );
}
