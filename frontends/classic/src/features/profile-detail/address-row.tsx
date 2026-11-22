"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A person's or an organisation's aimag, soum and bag as one detail, picked from the statistics office's
// list: the three names and the deepest unit's code are saved together, so they never disagree.

import { useState } from "react";

import { Button } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { AdminUnitPicker, type Place } from "@/shared/admin-units";
import { useI18n } from "@/shared/i18n";
import { detailsApi } from "./api";

/** The codes this detail stands for, a person's or an organisation's, in the order they are saved. */
export const placeCodes = (side: "person" | "org") => ({
  province: `${side}.address.province`,
  district: `${side}.address.district`,
  khoroo: `${side}.address.khoroo`,
  code: `${side}.address.admin_code`,
});

export function AddressEditor({
  side,
  value,
  entry,
  canEdit,
  onSaved,
  onClose,
}: {
  side: "person" | "org";
  value: Place;
  entry: number;
  canEdit: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Place>(value);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const shown = [value.province, value.district, value.khoroo].filter(Boolean).join(", ");

  const save = async () => {
    setBusy(true);
    setFailure("");
    try {
      const codes = placeCodes(side);
      for (const key of Object.keys(codes) as (keyof Place)[]) {
        if (draft[key] !== value[key]) await detailsApi.set(codes[key], draft[key], entry);
      }
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  };

  if (!canEdit) {
    return (
      <p className={shown ? "m-0 text-sm text-foreground" : "m-0 text-sm text-subtle"}>
        {shown || t("details.empty")}
        {value.code ? <span className="ms-2 font-mono text-xs text-subtle">{value.code}</span> : null}
      </p>
    );
  }
  return (
    <>
      <AdminUnitPicker value={draft} onChange={setDraft} />
      {failure ? <span className="text-xs text-danger">{failure}</span> : null}
      <div className="flex gap-2">
        <Button loading={busy} onClick={() => void save()}>
          {t("details.action.save")}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          {t("details.action.cancel")}
        </Button>
      </div>
    </>
  );
}
