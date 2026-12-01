"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Mongolia's administrative units — aimag or the capital, soum or district, bag or khoroo — as the
// National Statistics Office publishes them (1212.mn, table DT_NSO_0300_004V5, CC BY 4.0), with
// their MNS 5641 codes: 2 digits an aimag, 4 a soum, 6 a bag. public/admin-units.json is that table
// reshaped; rebuild it from the newest table when the units change. A place is picked in three
// steps and kept as names (what a letter prints) and the deepest code (what a register matches).

import { useEffect, useId, useState } from "react";

import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { useI18n } from "@/shared/i18n";

interface Unit {
  code: string;
  mn: string;
  en: string;
}

export interface Place {
  province: string;
  district: string;
  khoroo: string;
  /** The deepest unit picked: 2, 4 or 6 digits, or "" when none. */
  code: string;
}

let units: Promise<Unit[]> | null = null;

function loadUnits(): Promise<Unit[]> {
  // A static file this frontend serves from public/, not the API: request() would aim it at the API.
  // eslint-disable-next-line no-restricted-globals
  units ??= fetch("/admin-units.json")
    .then((res) => {
      if (!res.ok) throw new Error(`admin units: ${res.status}`);
      return res.json() as Promise<{ units: [string, string, string][] }>;
    })
    .then((data) => data.units.map(([code, mn, en]) => ({ code, mn, en })))
    .catch((error: unknown) => {
      units = null;
      throw error;
    });
  return units;
}

const CAPITAL = "11";

/** The code a place's names point at, for a place saved before codes were (or typed by hand). */
function codeOf(list: Unit[], place: Place): string {
  let code = "";
  for (const [name, digits] of [
    [place.province, 2],
    [place.district, 4],
    [place.khoroo, 6],
  ] as const) {
    const hit = name && list.find((u) => u.code.length === digits && u.code.startsWith(code) && u.mn === name.trim());
    if (!hit) break;
    code = hit.code;
  }
  return code;
}

export function AdminUnitPicker({ value, onChange, disabled }: { value: Place; onChange: (place: Place) => void; disabled?: boolean }) {
  const { t, locale } = useI18n();
  const id = useId();
  const [list, setList] = useState<Unit[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadUnits().then(setList, () => setFailed(true));
  }, []);

  const code = value.code || codeOf(list, value);
  const name = (u: Unit) => (locale === "en" ? u.en : u.mn);
  const options = (digits: number, parent: string) =>
    list
      .filter((u) => u.code.length === digits && u.code.startsWith(parent))
      .sort((a, b) =>
        digits === 2
          ? Number(b.code === CAPITAL) - Number(a.code === CAPITAL) || name(a).localeCompare(name(b), locale)
          : a.code.localeCompare(b.code),
      )
      .map((u) => ({ value: u.code, label: name(u) }));

  // Names are kept in Mongolian, the language of the register, whichever language picked them.
  // Picking a level clears the ones under it; clearing a level keeps the ones above.
  const pick = (digits: number, next: string | null) => {
    const target = next ?? code.slice(0, digits - 2);
    const at = (n: number) => (target.length >= n ? (list.find((u) => u.code === target.slice(0, n))?.mn ?? "") : "");
    onChange({ province: at(2), district: at(4), khoroo: at(6), code: target });
  };

  const levels = [
    { digits: 2, label: t("core.field.province"), parent: "" },
    { digits: 4, label: t("core.field.district"), parent: code.slice(0, 2) },
    { digits: 6, label: t("core.field.khoroo"), parent: code.slice(0, 4) },
  ];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      {levels.map((level) => (
        <Field key={level.digits}>
          <FieldLabel htmlFor={`${id}-${level.digits}`}>{level.label}</FieldLabel>
          <Combobox
            id={`${id}-${level.digits}`}
            value={code.length >= level.digits ? code.slice(0, level.digits) : null}
            onChange={(next) => pick(level.digits, next)}
            options={level.parent.length === level.digits - 2 ? options(level.digits, level.parent) : []}
            disabled={disabled || failed || (level.digits > 2 && code.length < level.digits - 2)}
            placeholder={failed ? t("core.unit.unavailable") : level.label}
            emptyText={t("core.unit.none")}
          />
        </Field>
      ))}
      {code ? (
        <span className="text-xs text-subtle">
          {t("core.field.admin_code")}: <b className="font-mono text-foreground">{code}</b>
        </span>
      ) : null}
    </div>
  );
}
