"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A person's aimag, soum and bag as one row, picked from the statistics office's list: the three
// names and the deepest unit's code are saved together, so they never disagree.

import { useState } from "react";

import { Button } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { AdminUnitPicker, type Place } from "@/shared/admin-units";
import { useI18n } from "@/shared/i18n";
import { detailsApi } from "./api";
import { useEditFromLink } from "./edit-link";
import { SummaryRow } from "./summary-row";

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
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Place>(value);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const shown = [value.province, value.district, value.khoroo].filter(Boolean).join(", ");
  useEditFromLink(Object.values(placeCodes(side)), () => {
    if (!canEdit) return;
    setDraft(value);
    setOpen(true);
  });

  const save = async (place: Place) => {
    setBusy(true);
    setFailure("");
    try {
      const codes = placeCodes(side);
      for (const key of Object.keys(codes) as (keyof Place)[]) {
        if (place[key] !== value[key]) await detailsApi.set(codes[key], place[key], entry);
      }
      setOpen(false);
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SummaryRow
      label={t("details.place")}
      filled={!!shown}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setDraft(value);
        setFailure("");
      }}
    >
      {canEdit ? (
        <>
          <AdminUnitPicker value={draft} onChange={setDraft} />
          {failure ? <span className="text-xs text-danger">{failure}</span> : null}
          <div className="flex gap-2">
            <Button loading={busy} onClick={() => void save(draft)}>
              {t("details.action.save")}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("details.action.cancel")}
            </Button>
          </div>
        </>
      ) : (
        <p className={shown ? "m-0 text-sm text-foreground" : "m-0 text-sm text-subtle"}>
          {shown || t("details.empty")}
          {value.code ? <span className="ms-2 font-mono text-xs text-subtle">{value.code}</span> : null}
        </p>
      )}
    </SummaryRow>
  );
}
