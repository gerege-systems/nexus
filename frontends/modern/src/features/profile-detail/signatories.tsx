"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Төлөөлж гарын үсэг зурах эрхтэй»: everyone e-ID names for the organisation's register, among people
// signed up here with e-ID (migration 00205, registry.eid_representations) — a row each, as «Name — role».
// Nobody types this list; «e-ID-ээс шинэчлэх» and each person's own e-ID reads keep it current.

import { BadgeCheck, PenLine } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/shared/i18n";

export function Signatories({ lines }: { lines: string[] }) {
  const { t } = useI18n();
  if (lines.length === 0) return <p className="m-0 px-5 py-4 text-sm text-subtle">{t("details.signatories.none")}</p>;
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {lines.map((line) => {
        const [name, role] = line.split(" — ");
        return (
          <li key={line} className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <PenLine aria-hidden className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="truncate text-sm text-foreground">{name}</b>
              {role ? <span className="text-xs text-subtle">{role}</span> : null}
            </span>
            <Badge tone="success">
              <BadgeCheck aria-hidden className="size-3" />
              {t("details.verified_eid")}
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}
