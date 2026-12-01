"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The RP applications (/cp/rp-applications) on a phone, as the 2026-10 mobile
// prototype draws them: back to the menu, the heading, the status filter and
// a card per application with its decision buttons. The page keeps the data
// and the decision dialog; this only draws them.

import type { ReactNode } from "react";
import { CircleCheck } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";

import type { RPApplication } from "@/portals/admin/console/api";
import type { Decision } from "@/portals/admin/console/rp-decide-dialog";
import { formatMoment } from "@/shared/datetime";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { PhoneFilter, PhonePageHead } from "@/shared/phone-ui";
import { Pill } from "@/portals/admin/console/phone/pill";

const k = (key: string) => key as TranslationKey;
const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

export default function RPPhone({
  rows,
  loaded,
  failure,
  status,
  setStatus,
  decide,
  dialog,
}: {
  rows: RPApplication[];
  loaded: boolean;
  failure: string;
  status: string;
  setStatus: (status: string) => void;
  decide: (row: RPApplication, decision: Decision) => void;
  /** The decision dialog, when open. */
  dialog?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <>
      <PhonePageHead
        back={{ label: t("web.phone.menu"), href: "/cp/profile" }}
        title={t("cp.section.rp_applications")}
        sub={t(k("cp.m.rp.sub"))}
      />
      <PhoneFilter
        options={[{ key: "all", label: t("cp.rp.status.all") }, ...STATUSES.map((key) => ({ key, label: t(`cp.rp.status.${key}`) }))]}
        value={status}
        onChange={setStatus}
        summary={loaded ? t(k("cp.m.rp.count"), { n: String(rows.length) }) : undefined}
      />
      {failure ? (
        <p role="alert" className="m-0 rounded-[14px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">
          {failure}
        </p>
      ) : null}
      {rows.map((row) => (
        <Application key={row.id} row={row} decide={decide} />
      ))}
      {rows.length === 0 ? (
        !loaded ? (
          <p role="status" className="m-0 flex items-center justify-center gap-2 py-8 text-[13px] text-subtle">
            <Spinner size="sm" decorative />
            {t("base.message.loading")}
          </p>
        ) : (
          <section className="flex flex-col items-center gap-3 rounded-[24px] border border-line bg-surface px-6 py-9 text-center">
            <span
              aria-hidden
              className="tone-teal grid size-[72px] place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-ink)]"
            >
              <CircleCheck className="size-8" strokeWidth={1.8} />
            </span>
            <b className="text-lg font-extrabold text-foreground">
              {status === "PENDING" ? t(k("cp.m.rp.none_pending")) : t("cp.rp.empty")}
            </b>
            <span className="text-sm leading-normal text-subtle">{t(k("cp.m.rp.empty_note"))}</span>
          </section>
        )
      ) : null}
      {dialog}
    </>
  );
}

function Application({ row, decide }: { row: RPApplication; decide: (row: RPApplication, decision: Decision) => void }) {
  const { t } = useI18n();
  const tone = row.status === "APPROVED" ? "teal" : row.status === "REJECTED" ? "red" : "amber";
  const contact = [row.contact_name, row.contact_email, row.contact_phone, row.user_email !== row.contact_email ? row.user_email : ""];
  const details = [row.website, row.callback_hosts, row.cert_subject, row.note];
  return (
    <article className="overflow-hidden rounded-[22px] border border-line bg-surface">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <b className="text-base font-extrabold break-words text-foreground">{row.org_name}</b>
            <span className="truncate font-mono text-xs font-semibold text-subtle">
              {[row.ca_application_id, row.org_register].filter(Boolean).join(" · ")}
            </span>
          </span>
          <Pill tone={tone} small>
            {t(`cp.rp.status.${row.status}` as TranslationKey)}
          </Pill>
        </div>
        {row.purpose ? <p className="m-0 text-[13px] leading-[1.45] text-foreground">{row.purpose}</p> : null}
        <Lines label={t("cp.rp.col_contact")} lines={contact} />
        <Lines label={t("cp.rp.col_details")} lines={details} />
        {row.review_note ? <Lines label={t("cp.rp.note")} lines={[row.review_note]} /> : null}
        <span className="text-xs text-subtle">{formatMoment(row.created_at)}</span>
      </div>
      {row.status === "PENDING" ? (
        <div className="grid grid-cols-2 border-t border-line">
          <button
            type="button"
            onClick={() => decide(row, "APPROVED")}
            className="h-[50px] border-e border-line text-sm font-bold text-accent-subtle-foreground"
          >
            {t("cp.rp.approve")}
          </button>
          <button type="button" onClick={() => decide(row, "REJECTED")} className="h-[50px] text-sm font-bold text-danger">
            {t("cp.rp.reject")}
          </button>
        </div>
      ) : null}
    </article>
  );
}

function Lines({ label, lines }: { label: string; lines: (string | undefined)[] }) {
  const shown = lines.filter(Boolean);
  if (!shown.length) return null;
  return (
    <div className="flex flex-col gap-0.5 text-xs">
      <span className="font-bold text-subtle">{label}</span>
      {shown.map((line) => (
        <span key={line} className="break-all text-foreground">
          {line}
        </span>
      ))}
    </div>
  );
}
