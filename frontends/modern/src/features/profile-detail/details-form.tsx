"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The details themselves, a section per category, a row per code with its value on it, and beside the
// list the picked one: edited, where it comes from, who sees it (./detail-panel). An address, a bank
// account, a job or an emergency contact holds up to three entries; the active one is what requests,
// forms and the overview read.

import { useState } from "react";
import { Plus, Star, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { describeError } from "@/shared/api/error";
import { useBoardSide } from "@/shared/board-side";
import { DetailsTodo } from "./details-todo";
import { useI18n } from "@/shared/i18n";
import { detailsApi, labelOf, type Entry, type Field, type Share, type Value } from "./api";
import { placeCodes } from "./address-row";
import { DefineField } from "./define-field";
import { DetailPanel, type Picked } from "./detail-panel";
import { EIDRefresh } from "./eid-refresh";
import { ParentRow } from "./parent-row";
import { Signatories } from "./signatories";
import { SummaryRow } from "./summary-row";
import { VERIFIED_HERE } from "./detail-row";

/**
 * What e-ID vouches for first, together and apart from the rest (it changes only through e-ID); then the
 * sections in the order a form asks: who, how to reach, where, who acts, how to pay, the rest.
 */
const ORDER = ["eid_open", "eid", "signatories", "identity", "contact", "address", "representative", "bank", "work", "emergency", "custom"];
const MAX = 3;

/** A link straight to one detail (`?edit=<code>`, as a request for missing details gives it): picked on arrival. */
function linked(): string {
  if (typeof window === "undefined") return "";
  const code = new URLSearchParams(window.location.search).get("edit") ?? "";
  // The address and the bank account are each one row: any of their details opens it.
  const side = (["person", "org"] as const).find((s) => code.startsWith(`${s}.address.`));
  return side ? `place:${side}` : /^(person|org)\.bank\./.test(code) ? "group:bank" : code;
}

export function DetailsForm({
  fields: catalog,
  values,
  entries,
  shares,
  canEdit,
  onChanged,
}: {
  fields: Field[];
  values: Map<string, Value>;
  /** Every entry filled in here, the alternatives too. */
  entries: Entry[];
  /** Shares of this workspace's details: who sees the picked one. */
  shares: Share[];
  canEdit: boolean;
  /** Something was saved, proven, made active or removed: read again. */
  onChanged: () => void;
}) {
  const { t, locale } = useI18n();
  // e-ID's fields gather in a card of their own on top; the signatories keep theirs, a row a person.
  // e-ID's fields gather on top in two even halves, side by side: what every connection sees (open), and the
  // rest; the open half's last ones go to the other while it is the longer by two or more.
  const eidFields = catalog.filter((f) => f.source === "eid" && f.code !== "org.signatories");
  const opens = eidFields.filter((f) => f.open);
  const openHalf = new Set(opens.slice(0, Math.min(opens.length, Math.ceil(eidFields.length / 2))).map((f) => f.code));
  const fields = catalog.map((f) =>
    f.source === "eid" && f.code !== "org.signatories" ? { ...f, category: openHalf.has(f.code) ? "eid_open" : "eid" } : f,
  );
  const [pick, setPick] = useState(linked);
  // On a computer in the board the panel is the frame's third column; elsewhere it stands beside the list.
  const slot = useBoardSide();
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
  // Every row as the panel reads it, gathered while the sections draw.
  const rowsByKey = new Map<string, Picked>();

  const act = async (run: () => Promise<void>) => {
    setFailure("");
    try {
      await run();
      onChanged();
    } catch (error) {
      setFailure(describeError(error, t));
    }
  };

  const eidHalves = categories.filter((c) => c === "eid_open" || c === "eid").length;
  const sections = categories.map((category) => {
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
    const section = t(`details.category.${category}`);
    const valueOf = (f: Field) => {
      if (!f.repeatable) return values.get(f.code);
      const e = entries.find((x) => x.code === f.code && x.entry === entry);
      return e ? { value: e.value, verified: false } : undefined;
    };
    const placeValue = (code: string) => {
      const f = all.find((x) => x.code === code);
      return (f && valueOf(f)?.value) || "";
    };
    // The address and the bank account are each one row, filled in as one (./address-row GroupEditor).
    const bank = category === "bank";
    const grouped = !!side || bank;
    const placeRow: Picked | null = grouped
      ? {
          key: side ? `place:${side}` : `group:${category}`,
          label: section,
          section,
          side: side ?? undefined,
          entry,
          place:
            side && place
              ? {
                  province: placeValue(place.province),
                  district: placeValue(place.district),
                  khoroo: placeValue(place.khoroo),
                  code: placeValue(place.code),
                }
              : undefined,
          parts: rows.map((f) => ({ field: f, value: valueOf(f)?.value ?? "" })),
          // The account holder is one's own name until changed: a person's, an organisation's legal one.
          defaults: bank
            ? {
                "person.bank.account_holder": [values.get("person.surname")?.value, values.get("person.given_name")?.value]
                  .filter(Boolean)
                  .join(" "),
                "org.bank.account_holder": values.get("org.legal_name")?.value || values.get("org.name")?.value || "",
              }
            : undefined,
        }
      : null;
    if (placeRow) rowsByKey.set(placeRow.key, placeRow);
    for (const f of grouped ? [] : rows) {
      rowsByKey.set(f.code, {
        key: f.code,
        label: labelOf(f, locale),
        section,
        field: f,
        value: valueOf(f),
        entry: f.repeatable ? entry : 1,
      });
    }

    return (
      <section key={category} className="mb-4 flex break-inside-avoid flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 px-1">
          <h3 className="m-0 me-auto text-xs font-bold tracking-wide text-subtle uppercase">
            {section} · {grouped ? all.length : rows.length}
          </h3>
          {/* Who sees it: an open detail every connection, the rest only those it is shared with. */}
          <small className="text-xs text-subtle">{t(category === "eid_open" ? "details.note.open" : "details.note.asked")}</small>
          {(category === "eid" || category === "eid_open" || category === "signatories") &&
          canEdit &&
          fields.some((f) => f.code === "org.director.name") ? (
            <EIDRefresh onDone={onChanged} />
          ) : null}
          {category === "custom" && canEdit ? (
            <button
              type="button"
              className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-subtle hover:bg-background-subtle hover:text-foreground"
              onClick={() => setDefining(true)}
            >
              <Plus aria-hidden className="size-3.5" />
              {t("details.custom.add")}
            </button>
          ) : null}
          {repeatable ? (
            <>
              {/* The entries' switch only once there is more than one: «1-р хувилбар · Идэвхтэй» alone says nothing. */}
              <div role="tablist" aria-label={section} className={count < 2 ? "hidden" : "flex gap-1 rounded-xl border border-line p-1"}>
                {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="tab"
                    aria-selected={n === entry}
                    onClick={() => setShown((s) => ({ ...s, [category]: n }))}
                    className={cn(
                      "flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold",
                      n === entry ? "bg-accent-soft text-accent-subtle-foreground" : "text-subtle hover:text-foreground",
                    )}
                  >
                    {t("details.entry", { n })}
                    {n === 1 ? <Badge tone="success">{t("details.active")}</Badge> : null}
                  </button>
                ))}
              </div>
              {canEdit && count < MAX ? (
                <button
                  type="button"
                  className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-subtle hover:bg-background-subtle hover:text-foreground"
                  onClick={() => {
                    setAdded((a) => ({ ...a, [category]: count + 1 }));
                    setShown((s) => ({ ...s, [category]: count + 1 }));
                  }}
                >
                  <Plus aria-hidden className="size-3.5" />
                  {t("details.action.add_entry")}
                </button>
              ) : null}
            </>
          ) : null}
        </div>
        <Card padding="none" className="overflow-hidden p-0">
          {rows.length === 0 && !placeRow ? <p className="m-0 px-4 py-3 text-sm text-subtle">{t("details.custom.none")}</p> : null}
          {/* One signer a row: who e-ID names for the register, never typed (registry.eid_representations). */}
          {category === "signatories" ? (
            <Signatories lines={(values.get("org.signatories")?.value ?? "").split("\n").filter(Boolean)} />
          ) : null}
          <ul className={category === "signatories" ? "hidden" : "m-0 flex list-none flex-col p-0"}>
            {category === "identity" && all.some((f) => f.code === "org.name") ? <ParentRow canEdit={canEdit} /> : null}
            {/* A group's details each a row, in the catalog's order; any of them opens the group's one editor. */}
            {placeRow
              ? all.map((f) => (
                  <SummaryRow
                    key={f.code}
                    label={labelOf(f, locale)}
                    value={valueOf(f)?.value ?? (f.code.endsWith("account_holder") ? (placeRow.defaults?.[f.code] ?? "") : "")}
                    sensitive={f.sensitive}
                    selected={pick === placeRow.key}
                    onSelect={() => setPick(placeRow.key)}
                  />
                ))
              : null}
            {(grouped ? [] : rows).map((f) => {
              const v = valueOf(f);
              return (
                <SummaryRow
                  key={f.code}
                  label={labelOf(f, locale)}
                  value={v?.value ?? ""}
                  verified={!!v?.verified}
                  unverified={VERIFIED_HERE.includes(f.code) && !v?.verified}
                  eid={f.source === "eid"}
                  sensitive={f.sensitive}
                  selected={pick === f.code}
                  onSelect={() => setPick(f.code)}
                />
              );
            })}
          </ul>
          {repeatable && canEdit && (entry > 1 || count > 1) ? (
            <div className="flex flex-wrap gap-2 border-t border-line px-4 py-2.5">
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
      </section>
    );
  });

  return (
    <div className={cn("grid items-start gap-4", !slot && "md:grid-cols-[minmax(0,1fr)_340px]")}>
      <div className="min-w-0">
        {failure ? <p className="m-0 mb-3 text-sm text-danger">{failure}</p> : null}
        {/* Two columns where the list has room (its own width, not the window's), each section kept whole: the browser balances them. */}
        <div className="@container">
          {/* e-ID's two halves heading the two columns, the rest under them. */}
          <div className="grid gap-x-4 @3xl:grid-cols-2">{sections.slice(0, eidHalves)}</div>
          <div className="gap-4 @3xl:columns-2">{sections.slice(eidHalves)}</div>
        </div>
      </div>
      <DetailPanel
        picked={rowsByKey.get(pick) ?? null}
        slot={slot}
        shares={shares}
        canEdit={canEdit}
        onClose={() => setPick("")}
        onChanged={onChanged}
      />
      {slot && !rowsByKey.has(pick) ? (
        <DetailsTodo rows={[...rowsByKey.values()]} canEdit={canEdit} onPick={setPick} onDefine={() => setDefining(true)} />
      ) : null}
      <DefineField
        open={defining}
        onClose={() => setDefining(false)}
        onDefined={(code) => {
          setDefining(false);
          setDefined((d) => [...d, code]);
          setPick(code);
          onChanged();
        }}
      />
    </div>
  );
}
