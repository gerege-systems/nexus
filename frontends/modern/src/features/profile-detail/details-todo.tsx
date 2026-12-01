"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The right panel of the details (./details-form) while no row is picked: not a fixed page but the work —
// how much is filled in, the next empty row to fill, what is still empty, and a field of one's own.

import { ChevronRight, PenLine, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { BoardSide } from "@/shared/board-side";
import { useI18n } from "@/shared/i18n";
import type { Picked } from "./detail-panel";

const filledIn = (row: Picked) => !!row.value?.value || !!row.parts?.some((part) => part.value);

export function DetailsTodo({
  rows,
  canEdit,
  onPick,
  onDefine,
}: {
  rows: Picked[];
  canEdit: boolean;
  onPick: (key: string) => void;
  onDefine: () => void;
}) {
  const { t } = useI18n();
  // e-ID's details are read from e-ID, not typed in: they count, but are not work.
  const own = rows.filter((row) => row.field?.source !== "eid");
  const done = own.filter(filledIn).length;
  const empty = own.filter((row) => !filledIn(row));
  const percent = own.length ? Math.round((done * 100) / own.length) : 100;
  return (
    <BoardSide title={t("details.todo.title")} sub={t("details.todo.filled", { done, total: own.length })}>
      <div className="flex flex-col gap-1.5">
        <div
          className="h-2 overflow-hidden rounded-full bg-background-subtle"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
        </div>
        <small className="text-xs text-subtle">{percent}%</small>
      </div>
      {canEdit && empty[0] ? (
        <Button onClick={() => onPick(empty[0].key)} className="w-full">
          <PenLine aria-hidden className="size-4" />
          {t("details.todo.next", { name: empty[0].label })}
        </Button>
      ) : null}
      {empty.length ? (
        <section className="flex flex-col">
          <b className="pb-1.5 text-xs font-bold text-muted">{t("details.todo.empty", { count: empty.length })}</b>
          <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
            {empty.slice(0, 8).map((row) => (
              <li key={row.key}>
                <button
                  type="button"
                  onClick={() => onPick(row.key)}
                  className="flex w-full items-center gap-2 py-2.5 text-start text-sm hover:text-accent"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-foreground">{row.label}</span>
                    <small className="truncate text-xs text-subtle">{row.section}</small>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="m-0 text-sm text-subtle">{t("details.todo.all_done")}</p>
      )}
      {canEdit ? (
        <Button variant="secondary" onClick={onDefine} className="w-full">
          <Plus aria-hidden className="size-4" />
          {t("details.todo.define")}
        </Button>
      ) : null}
    </BoardSide>
  );
}
