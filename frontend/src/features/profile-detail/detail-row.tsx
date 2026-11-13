"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// One detail's row: its label, its value with how it is vouched for, and how it is changed — edited
// right here when it is filled in here, proven by a code (phone, email), or changed where it lives.

import { useState } from "react";
import { BadgeCheck, Lock, Pencil, ShieldCheck, Trash2 } from "lucide-react";

import { Badge, Button, Input, Select, SelectContent, SelectItem, SelectTrigger } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { detailsApi, labelOf, ORG_RECORD, type Field, type Value } from "./api";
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
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const label = labelOf(f, locale);
  // Filled in here, or the organisation's own record: both are edited on this row, nowhere else.
  // What e-ID vouched for (a person's identity, an organisation's legal name and register) stays as it came.
  const editable = canEdit && !VERIFIED_HERE.includes(f.code) && (f.source === "self" || (f.code in ORG_RECORD && !v?.verified));

  const save = async () => {
    setBusy(true);
    setFailure("");
    try {
      await detailsApi.set(f.code, draft.trim(), entry);
      onSaved(f.code, draft.trim());
      setEditing(false);
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
      <span className="w-full shrink-0 text-[13px] font-bold text-foreground sm:w-48">
        {label}
        {f.sensitive ? <Lock aria-label={t("details.sensitive")} className="ms-1 inline size-3" /> : null}
      </span>
      {editing ? (
        <form
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {f.kind === "select" ? (
            <Select value={draft} onValueChange={setDraft}>
              <SelectTrigger className="w-56" aria-label={label} />
              <SelectContent>
                {f.options.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              className="min-w-56 flex-1"
              aria-label={label}
              type={INPUT[f.kind] ?? "text"}
              value={draft}
              maxLength={1000}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
            />
          )}
          <Button type="submit" size="sm" loading={busy}>
            {t("details.action.save")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
            {t("details.action.cancel")}
          </Button>
          {failure ? <span className="basis-full text-xs text-danger">{failure}</span> : null}
        </form>
      ) : (
        <>
          <span
            className={
              !v?.value
                ? "min-w-0 flex-1 text-sm text-subtle"
                : f.kind === "textarea"
                  ? "min-w-0 flex-1 whitespace-pre-line text-sm text-foreground"
                  : "min-w-0 flex-1 truncate text-sm text-foreground"
            }
          >
            {v?.value || t("details.empty")}
          </span>
          {v?.verified ? (
            <Badge tone="success">
              {f.source === "eid" ? <ShieldCheck aria-hidden className="size-3" /> : <BadgeCheck aria-hidden className="size-3" />}
              {/* On a phone the badge is its icon alone: e-ID's shield, a check for one verified here. */}
              <span className="sr-only sm:not-sr-only">{t(f.source === "eid" ? "details.verified_eid" : "details.verified")}</span>
            </Badge>
          ) : null}
          {/* Everything but e-ID's (and an organisation's name) can go, cleared right on its row. */}
          {editable && f.code !== "org.name" && v?.value ? (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`${label}: ${t("details.action.delete")}`}
              loading={busy}
              onClick={async () => {
                setBusy(true);
                setFailure("");
                try {
                  await detailsApi.set(f.code, "", entry);
                  onSaved(f.code, "");
                } catch (error) {
                  setFailure(describeError(error, t));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Trash2 aria-hidden className="size-4" />
            </Button>
          ) : null}
          {failure && !editing ? <span className="basis-full text-xs text-danger">{failure}</span> : null}
          {editable ? (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`${label}: ${t("details.action.edit")}`}
              onClick={() => {
                setEditing(true);
                setDraft(v?.value ?? "");
                setFailure("");
              }}
            >
              <Pencil aria-hidden className="size-4" />
            </Button>
          ) : VERIFIED_HERE.includes(f.code) && canEdit ? (
            <Button size="sm" variant={v?.verified ? "ghost" : "secondary"} onClick={() => onVerify(f.code as Verifying)}>
              {v?.verified ? (
                <>
                  <Pencil aria-hidden className="size-4 sm:hidden" />
                  <span className="sr-only sm:not-sr-only">{t("details.action.change")}</span>
                </>
              ) : (
                t("details.action.verify")
              )}
            </Button>
          ) : null}
        </>
      )}
    </li>
  );
}
