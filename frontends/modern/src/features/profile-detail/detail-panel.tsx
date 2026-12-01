"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The picked detail beside the list (./details-form): its value and how it is changed, where it comes
// from, and who sees it by the owner's consent, each stopped here. On a phone it is a dialog over the list.

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Place } from "@/shared/admin-units";
import { formatDay } from "@/shared/datetime";
import { keepTypedInput } from "@/shared/dialog";
import { usePhone } from "@/shared/hooks/use-phone";
import { useI18n } from "@/shared/i18n";
import { detailsApi, type Field, type Share, type Value } from "./api";
import { GroupEditor, placeCodes, type Part } from "./address-row";
import { DetailEditor } from "./detail-row";

/** A row of the list as the panel reads it: a detail, or the aimag-soum-bag that stands for four. */
export interface Picked {
  key: string;
  label: string;
  section: string;
  entry: number;
  field?: Field;
  value?: Pick<Value, "value" | "verified">;
  side?: "person" | "org";
  place?: Place;
  /** A category filled in as one (the address's street and postal code, the bank account): its details. */
  parts?: Part[];
  /** What an empty part starts as (the account holder: one's own name). */
  defaults?: Record<string, string>;
}

export function DetailPanel({
  picked,
  slot,
  shares,
  canEdit,
  onClose,
  onChanged,
}: {
  picked: Picked | null;
  /** The board's right column (shared/board-side): drawn there, full height, instead of beside the list. */
  slot: HTMLElement | null;
  shares: Share[];
  canEdit: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const phone = usePhone();
  const body = picked ? <Body picked={picked} shares={shares} canEdit={canEdit} onClose={onClose} onChanged={onChanged} /> : null;
  if (phone) {
    return (
      <Dialog open={!!picked} onOpenChange={(open) => !open && onClose()}>
        <DialogContent {...keepTypedInput()} className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{picked?.label}</DialogTitle>
          </DialogHeader>
          {body}
        </DialogContent>
      </Dialog>
    );
  }
  const inner = (
    <>
      <div className="flex flex-col gap-0.5 border-b border-line px-6 pt-3 pb-4">
        {/* As every panel's title in the board: the chosen title size, heavy, in the accent (portals/me/board/side-menu menuTitle). */}
        <b className="text-[length:var(--fs-title)] leading-[1.15] font-extrabold tracking-[-0.02em] text-accent">
          {t("details.panel.title")}
        </b>
        {picked ? <small className="text-[length:var(--fs-desc)] text-subtle">{picked.section}</small> : null}
      </div>
      <div className="flex flex-col gap-4 px-5 py-4">
        {picked ? (
          <>
            <h3 className="m-0 text-xl font-bold text-foreground">{picked.label}</h3>
            {body}
          </>
        ) : (
          <p className="m-0 text-sm text-subtle">{t("details.panel.hint")}</p>
        )}
      </div>
    </>
  );
  // Nothing picked: the board's column keeps its own (the account at a glance).
  if (slot) return picked ? createPortal(inner, slot) : null;
  return (
    <Card padding="none" className="sticky top-4 flex flex-col overflow-hidden p-0">
      {inner}
    </Card>
  );
}

function Body({
  picked: p,
  shares,
  canEdit,
  onClose,
  onChanged,
}: {
  picked: Picked;
  shares: Share[];
  canEdit: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const codes = p.parts
    ? [...(p.side ? Object.values(placeCodes(p.side)) : []), ...p.parts.map((x) => x.field.code)]
    : p.side
      ? Object.values(placeCodes(p.side))
      : [p.key];
  // Who reads it now: an approved share of this workspace's that holds it (every field once all is shared).
  const seeing = shares.filter(
    (s) => s.incoming && s.status === "approved" && (s.shared.length ? s.shared : s.fields).some((c) => codes.includes(c)),
  );
  const source = p.field?.source ?? "self";
  return (
    <div className="flex flex-col gap-4">
      {p.value?.verified ? (
        <Badge tone="success" className="self-start">
          <BadgeCheck aria-hidden className="size-3" />
          {t(source === "eid" ? "details.verified_eid" : "details.verified")}
        </Badge>
      ) : null}
      {p.parts ? (
        <GroupEditor
          key={`${p.key}/${p.entry}/${p.parts.map((x) => x.value).join("|")}/${Object.values(p.defaults ?? {}).join("|")}`}
          side={p.side}
          place={p.place}
          parts={p.parts}
          defaults={p.defaults}
          entry={p.entry}
          canEdit={canEdit}
          onSaved={onChanged}
          onClose={onClose}
        />
      ) : p.field ? (
        <DetailEditor
          key={`${p.key}/${p.entry}/${p.value?.value ?? ""}`}
          field={p.field}
          value={p.value}
          entry={p.entry}
          canEdit={canEdit}
          onSaved={onChanged}
          onClose={onClose}
        />
      ) : null}
      {source === "eid" ? <Note>{t("details.panel.eid_note")}</Note> : null}
      <dl className="m-0 flex items-center justify-between gap-3 border-t border-line pt-3 text-sm">
        <dt className="text-subtle">{t("details.panel.source")}</dt>
        <dd className="m-0 font-semibold text-foreground">{t(`details.source.${source}`)}</dd>
      </dl>
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h4 className="m-0 text-xs font-bold tracking-wide text-subtle uppercase">
            {t("details.panel.seeing")} · {seeing.length}
          </h4>
          <small className="text-xs text-subtle">{t("details.panel.by_consent")}</small>
        </div>
        {seeing.length === 0 ? <p className="m-0 text-sm text-subtle">{t("details.panel.nobody")}</p> : null}
        {seeing.map((s) => (
          <div key={s.id} className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-subtle-foreground">
              {s.party_name
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0])
                .join("")
                .toUpperCase()}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="truncate text-sm text-foreground">{s.party_name}</b>
              <small className="text-xs text-subtle">{t("details.panel.since", { date: formatDay(s.decided_at ?? s.created_at) })}</small>
            </span>
            {canEdit ? (
              <Button size="sm" variant="ghost" className="text-danger" onClick={() => void detailsApi.end(s.id).then(onChanged)}>
                {t("details.panel.stop")}
              </Button>
            ) : null}
          </div>
        ))}
      </section>
      <Note>{t("details.panel.change_note")}</Note>
    </div>
  );
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="m-0 rounded-xl border border-line px-3 py-2.5 text-xs leading-relaxed text-subtle">{children}</p>
);
