"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// One detail in the panel beside the list (./details-form): edited when it is filled in here, proven by a
// code (phone, email), or read only where it lives elsewhere (e-ID). Keyed by the detail and its entry, so
// picking another starts from that one's value.

import { useState } from "react";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { api } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { detailsApi, labelOf, ORG_RECORD, type Field, type Value } from "./api";
import { VerifyBody, type Verifying } from "./verify-dialog";

const INPUT: Partial<Record<Field["kind"], string>> = { date: "date", email: "email", phone: "tel", number: "number", url: "url" };

const EMPLOYER = "person.employer";
/** A list's last choice that lets one type what the list has not (registry.set_profile_value, 00226). */
const OTHER = "Бусад";

/** A list to pick from; its «Бусад» opens a field to type in. A value kept from before that is not listed shows as typed. */
function PickOrType({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useI18n();
  const typed = options.includes(OTHER);
  const [other, setOther] = useState(typed && !!value && !options.includes(value));
  const list = !typed && value && !options.includes(value) ? [value, ...options] : options;
  return (
    <>
      <Select
        value={other ? OTHER : value}
        onValueChange={(v) => {
          setOther(typed && v === OTHER);
          onChange(v === OTHER ? "" : v);
        }}
      >
        <SelectTrigger aria-label={label} />
        <SelectContent>
          {list.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {other ? (
        <Input
          aria-label={label}
          value={value}
          maxLength={1000}
          autoFocus
          placeholder={t("details.other_type")}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : null}
    </>
  );
}

/** The person's phone and email, the organisation's email: proven by a code right here. */
export const VERIFIED_HERE = ["person.phone", "person.email", "org.email"];

export function DetailEditor({
  field: f,
  value: v,
  entry,
  canEdit,
  onSaved,
  onClose,
}: {
  field: Field;
  value: Pick<Value, "value" | "verified"> | undefined;
  /** Which entry of a repeatable detail this edits (1 otherwise). */
  entry: number;
  canEdit: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const [draft, setDraft] = useState(v?.value ?? "");
  // The employer is picked from the organisations one belongs to (or typed, «Бусад»).
  const orgs = useResource(
    () => (f.code === EMPLOYER ? api.profile().then((p) => p.organisations.map((o) => o.name)) : Promise.resolve([] as string[])),
    { initial: [] as string[] },
  ).data;
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const label = labelOf(f, locale);
  // Filled in here, or the organisation's own record: both are edited here, nowhere else.
  // What e-ID vouched for (a person's identity, an organisation's legal name and register) stays as it came.
  const editable = canEdit && !VERIFIED_HERE.includes(f.code) && (f.source === "self" || (f.code in ORG_RECORD && !v?.verified));

  const write = async (next: string) => {
    setBusy(true);
    setFailure("");
    try {
      await detailsApi.set(f.code, next, entry);
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  if (VERIFIED_HERE.includes(f.code) && canEdit) {
    return <VerifyBody which={f.code as Verifying} current={v?.value ?? ""} onDone={onSaved} />;
  }
  if (!editable) {
    return (
      <p className={v?.value ? "m-0 text-sm whitespace-pre-line text-foreground" : "m-0 text-sm text-subtle"}>
        {v?.value || t("details.empty")}
      </p>
    );
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void write(draft.trim());
      }}
    >
      {/* A list to pick from — the employer from one's own organisations — its «Бусад» typed (00226). */}
      {f.kind === "select" || f.code === EMPLOYER ? (
        <PickOrType label={label} options={f.code === EMPLOYER ? [...orgs, OTHER] : f.options} value={draft} onChange={setDraft} />
      ) : f.kind === "textarea" ? (
        <Textarea aria-label={label} value={draft} maxLength={1000} rows={4} onChange={(e) => setDraft(e.target.value)} />
      ) : (
        <Input
          aria-label={label}
          type={INPUT[f.kind] ?? "text"}
          value={draft}
          maxLength={1000}
          onChange={(e) => setDraft(e.target.value)}
        />
      )}
      {failure ? <span className="text-xs text-danger">{failure}</span> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={draft.trim() === (v?.value ?? "")}>
          {t("details.action.save")}
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          {t("details.action.cancel")}
        </Button>
        {/* Everything but e-ID's (and an organisation's name) can go. */}
        {f.code !== "org.name" && v?.value ? (
          <Button type="button" variant="ghost" className="ms-auto text-danger" disabled={busy} onClick={() => void write("")}>
            <Trash2 aria-hidden className="size-4" />
            {t("details.action.delete")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
