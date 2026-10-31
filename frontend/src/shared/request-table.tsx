"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Хүсэлт»'s one list, Inbox and Outbox alike, drawn as the document app's
// «Ирсэн баримт» is: state chips with their counts and a search over a card,
// then a table — the request, who it is from (or to), the app it came
// through, its state and when. Every row says where it came from and went
// (docs/REQUESTS.md); there is no tab per app. On a phone the columns stack.

import { useState } from "react";

import { RelativeTime, cn } from "@gerege-systems/ui";
import { usePhone } from "@/shared/hooks/use-phone";
import { useI18n, type TranslationKey } from "@/shared/i18n";

// A request's state, as text, tone and the filter it falls under: the states
// both sides share (backend nexus.Request*), and SEEN for an ask the citizen
// has opened. Another word is shown as it is.
export const REQUEST_STATES: Record<string, { label: TranslationKey; tone: string; bucket: string }> = {
  PENDING: { label: "web.inbox.state.pending", tone: "tone-amber", bucket: "pending" },
  IN_PROGRESS: { label: "web.inbox.state.in_progress", tone: "tone-blue", bucket: "pending" },
  SEEN: { label: "web.inbox.state.seen", tone: "tone-slate", bucket: "done" },
  ACCEPTED: { label: "web.inbox.state.accepted", tone: "tone-teal", bucket: "done" },
  DONE: { label: "web.inbox.state.done", tone: "tone-teal", bucket: "done" },
  DECLINED: { label: "web.inbox.state.declined", tone: "tone-red", bucket: "declined" },
  CANCELLED: { label: "web.inbox.state.cancelled", tone: "tone-slate", bucket: "declined" },
};

/** A request's state for a row, in the reader's language. */
export function requestState(status: string, t: (key: TranslationKey) => string) {
  const known = REQUEST_STATES[status];
  return {
    state: known ? { label: t(known.label), tone: known.tone } : { label: status, tone: "tone-slate" },
    bucket: known?.bucket ?? "pending",
  };
}

// The platform's own request codes, by name; an app's code is shown as it is.
const CODE_TITLES: Record<string, TranslationKey> = {
  join_request: "web.inbox.join_ask",
  "demo.certificate": "web.demo.kind.certificate",
  "demo.appointment": "web.demo.kind.appointment",
  "demo.complaint": "web.demo.kind.complaint",
};

/** What a request's code reads as: the platform's own, or the app's word. */
export const requestTitle = (code: string, t: (key: TranslationKey) => string) => (CODE_TITLES[code] ? t(CODE_TITLES[code]) : code);

/**
 * The app a request came through, by name: the platform's own (the core's,
 * «Демо хүсэлт»'s) by theirs, an installed app by the menu's.
 */
export function appLabel(id: string, menus: { app_id?: string; app_name?: string }[], t: (key: TranslationKey) => string) {
  if (id === "io.gerege.nexus.demo") return t("web.demo.title");
  if (id === "io.gerege.nexus.core") return t("web.services.platform");
  return menus.find((m) => m.app_id === id && m.app_name)?.app_name || t("web.services.platform");
}

/** The filters every list offers. */
export const requestFilters = (t: (key: TranslationKey) => string) => [
  { key: "pending", label: t("web.inbox.state.pending") },
  { key: "done", label: t("web.requests.state.done") },
  { key: "declined", label: t("web.inbox.state.declined") },
  { key: "all", label: t("web.services.all") },
];

export type RequestRow = {
  key: string;
  at: string;
  title: string;
  detail?: string;
  /** Who it is from (Inbox) or to (Outbox): an organisation, a person. */
  party: string;
  /** The app it came through, or the platform. */
  app: string;
  /** Its state as text, in a tone (tone-amber, tone-teal…). */
  state: { label: string; tone: string };
  /** The filter it belongs to. */
  bucket: string;
  open?: () => void;
  actions?: React.ReactNode;
};

export type RequestFilter = { key: string; label: string };

export function RequestTable({
  rows,
  filters,
  partyLabel,
  empty,
}: {
  rows: RequestRow[];
  /** The state chips, the first one chosen at the start; "all" lists every row. */
  filters: RequestFilter[];
  partyLabel: string;
  empty: string;
}) {
  const { t } = useI18n();
  const phone = usePhone();
  const [filter, setFilter] = useState(filters[0].key);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const count = (key: string) => rows.filter((row) => key === "all" || row.bucket === key).length;
  const shown = rows.filter(
    (row) =>
      (filter === "all" || row.bucket === filter) &&
      (!needle || `${row.title} ${row.detail ?? ""} ${row.party} ${row.app}`.toLowerCase().includes(needle)),
  );
  const cell = "px-5 py-3.5 align-middle";

  return (
    <section className="overflow-hidden rounded-[20px] border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 p-5 max-sm:p-4">
        <div role="radiogroup" aria-label={t("web.requests.state")} className="flex min-w-0 flex-1 flex-wrap gap-2">
          {filters.map((f) => {
            const on = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setFilter(f.key)}
                className={cn(
                  "h-9 rounded-lg border px-3 text-[13px] font-semibold",
                  on ? "border-accent/40 bg-accent-soft text-accent-subtle-foreground" : "border-line bg-surface text-foreground",
                )}
              >
                {f.label}
                {f.key === filters[0].key ? ` · ${count(f.key)}` : ""}
              </button>
            );
          })}
        </div>
        <input
          type="text"
          role="searchbox"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("web.requests.search")}
          aria-label={t("web.requests.search")}
          className="h-10 w-64 rounded-xl border border-line bg-surface px-3.5 text-sm text-foreground outline-none max-sm:w-full"
        />
      </div>

      {phone ? (
        <ul className="m-0 list-none border-t border-line p-0">
          {shown.length === 0 ? <li className="px-4 py-8 text-center text-sm text-muted">{empty}</li> : null}
          {shown.map((row) => (
            <li key={row.key} className="flex flex-col gap-2 border-b border-line px-4 py-3 last:border-b-0">
              <button
                type="button"
                onClick={row.open}
                disabled={!row.open}
                className="flex flex-col gap-1 text-start disabled:cursor-default"
              >
                <span className="flex items-start gap-2">
                  <b className="min-w-0 flex-1 text-sm text-foreground">{row.title}</b>
                  <State state={row.state} />
                </span>
                {row.detail ? <span className="truncate text-xs text-muted">{row.detail}</span> : null}
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-subtle">
                  <span className="truncate">
                    {row.party} · {row.app}
                  </span>
                  <span aria-hidden>·</span>
                  <RelativeTime date={row.at} className="shrink-0" />
                </span>
              </button>
              {row.actions}
            </li>
          ))}
        </ul>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-line bg-background-subtle text-start text-[11px] font-bold tracking-[0.06em] text-subtle uppercase">
              <th className={cn(cell, "py-3 text-start")}>{t("web.requests.col.request")}</th>
              <th className={cn(cell, "py-3 text-start")}>{partyLabel}</th>
              <th className={cn(cell, "py-3 text-start")}>{t("web.requests.col.app")}</th>
              <th className={cn(cell, "py-3 text-start")}>{t("web.requests.col.state")}</th>
              <th className={cn(cell, "py-3 text-start")}>{t("web.requests.col.when")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-sm text-muted">
                  {empty}
                </td>
              </tr>
            ) : null}
            {shown.map((row) => (
              <tr
                key={row.key}
                onClick={row.open}
                className={cn("border-b border-line last:border-b-0", row.open && "cursor-pointer hover:bg-background-subtle")}
              >
                <td className={cn(cell, "max-w-[340px]")}>
                  <b className="block truncate text-foreground">{row.title}</b>
                  {row.detail ? <span className="block truncate text-xs text-muted">{row.detail}</span> : null}
                  {row.actions ? (
                    <span className="mt-2 flex" onClick={(e) => e.stopPropagation()}>
                      {row.actions}
                    </span>
                  ) : null}
                </td>
                <td className={cn(cell, "text-foreground")}>{row.party}</td>
                <td className={cn(cell, "text-muted")}>{row.app}</td>
                <td className={cell}>
                  <State state={row.state} />
                </td>
                <td className={cn(cell, "whitespace-nowrap text-muted")}>
                  <RelativeTime date={row.at} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function State({ state }: { state: RequestRow["state"] }) {
  return (
    <span
      className={cn(
        state.tone,
        "shrink-0 rounded-full bg-[var(--tone-soft)] px-2.5 py-1 text-xs font-bold whitespace-nowrap text-[var(--tone-ink)]",
      )}
    >
      {state.label}
    </span>
  );
}
