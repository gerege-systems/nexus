"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A person's aimag, soum and bag as one row, picked from the statistics office's list: the three
// names and the deepest unit's code are saved together, so they never disagree.

import { useState } from "react";
import { Pencil } from "lucide-react";

import { Button } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { AdminUnitPicker, type Place } from "@/shared/admin-units";
import { useI18n } from "@/shared/i18n";
import { detailsApi } from "./api";

/** The codes this row stands for, a person's or an organisation's, in the order they are saved. */
export const placeCodes = (side: "person" | "org") => ({
  province: `${side}.address.province`,
  district: `${side}.address.district`,
  khoroo: `${side}.address.khoroo`,
  code: `${side}.address.admin_code`,
});

export function AddressRow({
  side,
  value,
  entry,
  canEdit,
  onSaved,
}: {
  side: "person" | "org";
  value: Place;
  entry: number;
  canEdit: boolean;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Place | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const shown = [value.province, value.district, value.khoroo].filter(Boolean).join(", ");

  const save = async (place: Place) => {
    setBusy(true);
    setFailure("");
    try {
      const codes = placeCodes(side);
      for (const key of Object.keys(codes) as (keyof Place)[]) {
        if (place[key] !== value[key]) await detailsApi.set(codes[key], place[key], entry);
      }
      setDraft(null);
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
      <span className="w-full shrink-0 text-[13px] font-bold text-foreground sm:w-48 self-start">{t("details.place")}</span>
      {draft ? (
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <AdminUnitPicker value={draft} onChange={setDraft} />
          <div className="flex gap-2">
            <Button size="sm" loading={busy} onClick={() => void save(draft)}>
              {t("details.action.save")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
              {t("details.action.cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <span className={shown ? "min-w-0 flex-1 text-sm text-foreground" : "min-w-0 flex-1 text-sm text-subtle"}>
            {shown || t("details.empty")}
            {value.code ? <span className="ms-2 font-mono text-xs text-subtle">{value.code}</span> : null}
          </span>
          {canEdit ? (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`${t("details.place")}: ${t("details.action.edit")}`}
              onClick={() => setDraft(value)}
            >
              <Pencil aria-hidden className="size-4" />
            </Button>
          ) : null}
        </>
      )}
      {failure ? <span className="basis-full text-xs text-danger">{failure}</span> : null}
    </li>
  );
}
