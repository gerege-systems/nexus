"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The details themselves, a section per category, a row per code (as a Google Account's
// «Personal info» reads): a verified value from e-ID is shown, never edited; one the account or
// the organisation profile holds says where to change it; the rest are filled in right here.

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Lock, Pencil } from "lucide-react";

import { Badge, Button, Card, Input, Select, SelectContent, SelectItem, SelectTrigger } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { detailsApi, labelOf, type Field, type Value } from "./api";
import { VerifyDialog, type Verifying } from "./verify-dialog";

const INPUT: Partial<Record<Field["kind"], string>> = { date: "date", email: "email", phone: "tel", number: "number", url: "url" };

/** The sections in the order a form asks: who, how to reach, where, who acts, how to pay, the rest. */
const ORDER = ["identity", "contact", "address", "representative", "bank", "work", "emergency"];

/** Where a value not filled in here is changed. */
const ELSEWHERE: Partial<Record<Field["source"], { href: string; label: string }>> = {
  org_profile: { href: "/settings/general", label: "details.source.org_profile" },
};

/** The person's phone and email, proven by a code right here. */
const VERIFIED_HERE: string[] = ["person.phone", "person.email"];

export function DetailsForm({
  fields,
  values,
  canEdit,
  onSaved,
  onVerified,
}: {
  fields: Field[];
  values: Map<string, Value>;
  canEdit: boolean;
  onSaved: (code: string, value: string) => void;
  /** After a phone or an email was proven: the details are read again. */
  onVerified: () => void;
}) {
  const { t, locale } = useI18n();
  const [editing, setEditing] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [verifying, setVerifying] = useState<Verifying>("");
  const categories = [...new Set(fields.map((f) => f.category))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));

  const save = async (code: string) => {
    setBusy(true);
    setFailure("");
    try {
      await detailsApi.set(code, draft.trim());
      onSaved(code, draft.trim());
      setEditing("");
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {categories.map((category) => (
        <Card key={category} className="flex flex-col p-0">
          <h3 className="m-0 border-b border-line px-5 py-3 text-sm font-bold text-foreground">{t(`details.category.${category}`)}</h3>
          <ul className="m-0 flex list-none flex-col p-0">
            {fields
              .filter((f) => f.category === category)
              .map((f) => {
                const v = values.get(f.code);
                const elsewhere = ELSEWHERE[f.source];
                return (
                  <li key={f.code} className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
                    <span className="w-48 shrink-0 text-[13px] text-subtle">
                      {labelOf(f, locale)}
                      {f.sensitive ? <Lock aria-label={t("details.sensitive")} className="ms-1 inline size-3" /> : null}
                    </span>
                    {editing === f.code ? (
                      <form
                        className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void save(f.code);
                        }}
                      >
                        {f.kind === "select" ? (
                          <Select value={draft} onValueChange={setDraft}>
                            <SelectTrigger className="w-56" aria-label={labelOf(f, locale)} />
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
                            aria-label={labelOf(f, locale)}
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
                        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing("")}>
                          {t("details.action.cancel")}
                        </Button>
                        {failure ? <span className="basis-full text-xs text-danger">{failure}</span> : null}
                      </form>
                    ) : (
                      <>
                        <span className={v ? "min-w-0 flex-1 truncate text-sm text-foreground" : "min-w-0 flex-1 text-sm text-subtle"}>
                          {v?.value || t("details.empty")}
                        </span>
                        {v?.verified ? (
                          <Badge tone="success">
                            <BadgeCheck aria-hidden className="size-3" />
                            {t(f.source === "eid" ? "details.verified_eid" : "details.verified")}
                          </Badge>
                        ) : null}
                        {f.source === "self" && canEdit ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`${labelOf(f, locale)}: ${t("details.action.edit")}`}
                            onClick={() => {
                              setEditing(f.code);
                              setDraft(v?.value ?? "");
                              setFailure("");
                            }}
                          >
                            <Pencil aria-hidden className="size-4" />
                          </Button>
                        ) : VERIFIED_HERE.includes(f.code) && canEdit ? (
                          <Button size="sm" variant={v?.verified ? "ghost" : "secondary"} onClick={() => setVerifying(f.code as Verifying)}>
                            {t(v?.verified ? "details.action.change" : "details.action.verify")}
                          </Button>
                        ) : elsewhere && canEdit ? (
                          <Link href={elsewhere.href} className="text-xs font-semibold text-accent hover:underline">
                            {t(elsewhere.label)}
                          </Link>
                        ) : null}
                      </>
                    )}
                  </li>
                );
              })}
          </ul>
        </Card>
      ))}
      <VerifyDialog
        which={verifying}
        onClose={() => {
          setVerifying("");
          onVerified();
        }}
      />
    </div>
  );
}
