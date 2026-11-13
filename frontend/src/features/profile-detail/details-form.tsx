"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The details themselves, a section per category, a row per code (as a Google Account's
// «Personal info» reads). An address, a bank account, a job or an emergency contact holds up to
// three entries; the active one is what requests, forms and the overview read.

import { useState } from "react";
import { Plus, Star, Trash2 } from "lucide-react";

import { Badge, Button, Card, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { detailsApi, type Entry, type Field, type Value } from "./api";
import { AddressRow, placeCodes } from "./address-row";
import { DefineField } from "./define-field";
import { EIDRefresh } from "./eid-refresh";
import { ParentRow } from "./parent-row";
import { Signatories } from "./signatories";
import { DetailRow } from "./detail-row";
import { VerifyDialog, type Verifying } from "./verify-dialog";

/**
 * What e-ID vouches for first, together and apart from the rest (it changes only through e-ID); then the
 * sections in the order a form asks: who, how to reach, where, who acts, how to pay, the rest.
 */
const ORDER = ["eid", "signatories", "identity", "contact", "address", "representative", "bank", "work", "emergency", "custom"];
const MAX = 3;

export function DetailsForm({
  fields: catalog,
  values,
  entries,
  canEdit,
  onChanged,
}: {
  fields: Field[];
  values: Map<string, Value>;
  /** Every entry filled in here, the alternatives too. */
  entries: Entry[];
  canEdit: boolean;
  /** Something was saved, proven, made active or removed: read again. */
  onChanged: () => void;
}) {
  const { t } = useI18n();
  // e-ID's fields gather in a card of their own on top; the signatories keep theirs, a row a person.
  const fields = catalog.map((f) => (f.source === "eid" && f.code !== "org.signatories" ? { ...f, category: "eid" } : f));
  const [verifying, setVerifying] = useState<Verifying>("");
  const [shown, setShown] = useState<Record<string, number>>({});
  const [added, setAdded] = useState<Record<string, number>>({});
  const [failure, setFailure] = useState("");
  const [defining, setDefining] = useState(false);
  const [defined, setDefined] = useState<string[]>([]);
  // Custom fields are everybody's names: this workspace's section holds the ones it filled in or just made.
  const mineOnly = (f: Field) => f.category !== "custom" || !!values.get(f.code)?.value || defined.includes(f.code);
  const categories = [...new Set([...fields.map((f) => f.category), ...(canEdit ? ["custom"] : [])])].sort(
    (a, b) => ORDER.indexOf(a) - ORDER.indexOf(b),
  );

  const act = async (run: () => Promise<void>) => {
    setFailure("");
    try {
      await run();
      onChanged();
    } catch (error) {
      setFailure(describeError(error, t));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {failure ? <p className="m-0 text-sm text-danger">{failure}</p> : null}
      {categories.map((category) => {
        const all = fields.filter((f) => f.category === category && mineOnly(f));
        // Aimag, soum and bag (and the code) are one row, picked from the statistics office's list.
        const side = all.some((f) => f.code === "person.address.province")
          ? "person"
          : all.some((f) => f.code === "org.address.province")
            ? "org"
            : null;
        const place = side ? placeCodes(side) : null;
        const placed: string[] = place ? Object.values(place) : [];
        const rows = all.filter((f) => !placed.includes(f.code));
        const repeatable = all.some((f) => f.repeatable);
        const codes = new Set(all.filter((f) => f.repeatable).map((f) => f.code));
        const filled = Math.max(1, ...entries.filter((e) => codes.has(e.code)).map((e) => e.entry));
        const count = Math.min(MAX, Math.max(filled, added[category] ?? 0));
        const entry = repeatable ? Math.min(shown[category] ?? 1, count) : 1;
        const valueOf = (f: Field) => {
          if (!f.repeatable) return values.get(f.code);
          const e = entries.find((x) => x.code === f.code && x.entry === entry);
          return e ? { value: e.value, verified: false } : undefined;
        };
        const placeValue = (code: string) => {
          const f = all.find((x) => x.code === code);
          return (f && valueOf(f)?.value) || "";
        };
        return (
          <Card key={category} padding="none" className="flex flex-col p-0">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
              <h3 className="m-0 me-auto text-sm font-bold text-foreground">{t(`details.category.${category}`)}</h3>
              {(category === "eid" || category === "signatories") && canEdit && fields.some((f) => f.code === "org.director.name") ? (
                <EIDRefresh onDone={onChanged} />
              ) : null}
              {category === "custom" && canEdit ? (
                <Button size="sm" variant="ghost" onClick={() => setDefining(true)}>
                  <Plus aria-hidden className="size-4" />
                  {t("details.custom.add")}
                </Button>
              ) : null}
              {repeatable ? (
                <>
                  {/* The entries' switch only once there is more than one: «1-р хувилбар · Идэвхтэй» alone says nothing. */}
                  <div
                    role="tablist"
                    aria-label={t(`details.category.${category}`)}
                    className={count < 2 ? "hidden" : "flex gap-1 rounded-xl border border-line p-1"}
                  >
                    {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        role="tab"
                        aria-selected={n === entry}
                        onClick={() => setShown((s) => ({ ...s, [category]: n }))}
                        className={cn(
                          "flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold",
                          n === entry ? "bg-accent-soft text-accent-subtle-foreground" : "text-subtle hover:text-foreground",
                        )}
                      >
                        {t("details.entry", { n })}
                        {n === 1 ? <Badge tone="success">{t("details.active")}</Badge> : null}
                      </button>
                    ))}
                  </div>
                  {canEdit && count < MAX ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setAdded((a) => ({ ...a, [category]: count + 1 }));
                        setShown((s) => ({ ...s, [category]: count + 1 }));
                      }}
                    >
                      <Plus aria-hidden className="size-4" />
                      {t("details.action.add_entry")}
                    </Button>
                  ) : null}
                </>
              ) : null}
            </div>
            {rows.length === 0 ? <p className="m-0 px-5 py-4 text-sm text-subtle">{t("details.custom.none")}</p> : null}
            {/* One signer a row: who e-ID names for the register, never typed (registry.eid_representations). */}
            {category === "signatories" ? (
              <Signatories lines={(values.get("org.signatories")?.value ?? "").split("\n").filter(Boolean)} />
            ) : null}
            <ul className={category === "signatories" ? "hidden" : "m-0 flex list-none flex-col p-0"}>
              {category === "identity" && all.some((f) => f.code === "org.name") ? <ParentRow canEdit={canEdit} /> : null}
              {side && place ? (
                <AddressRow
                  side={side}
                  key={`place/${entry}`}
                  entry={entry}
                  canEdit={canEdit}
                  onSaved={onChanged}
                  value={{
                    province: placeValue(place.province),
                    district: placeValue(place.district),
                    khoroo: placeValue(place.khoroo),
                    code: placeValue(place.code),
                  }}
                />
              ) : null}
              {rows.map((f) => (
                <DetailRow
                  key={`${f.code}/${f.repeatable ? entry : 1}`}
                  field={f}
                  value={valueOf(f)}
                  entry={f.repeatable ? entry : 1}
                  canEdit={canEdit}
                  onSaved={onChanged}
                  onVerify={setVerifying}
                />
              ))}
            </ul>
            {repeatable && canEdit && (entry > 1 || count > 1) ? (
              <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3">
                {entry > 1 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void act(async () => {
                        await detailsApi.makeActive(category, entry);
                        setShown((v) => ({ ...v, [category]: 1 }));
                      })
                    }
                  >
                    <Star aria-hidden className="size-4" />
                    {t("details.action.make_active")}
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void act(async () => {
                      await detailsApi.removeEntry(category, entry);
                      setAdded((a) => ({ ...a, [category]: 0 }));
                      setShown((s) => ({ ...s, [category]: 1 }));
                    })
                  }
                >
                  <Trash2 aria-hidden className="size-4" />
                  {t("details.action.remove_entry")}
                </Button>
              </div>
            ) : null}
          </Card>
        );
      })}
      <DefineField
        open={defining}
        onClose={() => setDefining(false)}
        onDefined={(code) => {
          setDefining(false);
          setDefined((d) => [...d, code]);
          onChanged();
        }}
      />
      <VerifyDialog
        which={verifying}
        current={values.get("org.email")?.value ?? ""}
        onClose={() => {
          setVerifying("");
          onChanged();
        }}
      />
    </div>
  );
}
