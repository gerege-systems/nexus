"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Хүсэлт»'s one list, Inbox and Outbox alike: every row says where it came
// from and went (docs/REQUESTS.md); there is no tab per app.

import { useState } from "react";

import { CircleCheck } from "lucide-react";

import { RelativeTime, cn } from "@gerege-systems/ui";
import { Initials, MessagesEmpty, MessagesHead, MessagesShell, rowClass, segItem, segTrack, shortWhen } from "@/shared/messages-shell";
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
  // Another organisation's service asked for (migration 00204); the row's detail names which.
  service_request: "offerings.request.title",
};

/**
 * What a request's code reads as: the platform's own word, the app's (its request kind of that id, from
 * /menus/requests), else plainly «Хүсэлт» — never the code itself («demo.complaint»), which is an app's
 * identifier, not a word anybody reads.
 */
export const requestTitle = (code: string, t: (key: TranslationKey) => string, kinds: { id: string; label: string }[] = []) =>
  CODE_TITLES[code] ? t(CODE_TITLES[code]) : kinds.find((k) => k.id === code)?.label || t("web.inbox.requests");

/**
 * The app a request came through, by name: the core's by its own, an
 * installed app by the menu's.
 */
export function appLabel(id: string, menus: { app_id?: string; app_name?: string }[], t: (key: TranslationKey) => string) {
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

/**
 * The requests in «Харилцаа»'s frame (shared/messages-shell): the state filters at the end of the tabs' row, the list on
 * the left, the one picked on the right — who it is from (or to), the app, when and its state, what was
 * answered, and what can be done with it here.
 */
export function RequestTable({
  rows,
  filters,
  partyLabel,
  empty,
  home,
  progress,
}: {
  rows: RequestRow[];
  /** The state chips, the first one chosen at the start; "all" lists every row. */
  filters: RequestFilter[];
  partyLabel: string;
  empty: string;
  home: boolean;
  /** The sender's side: how far each request has come (sent, being handled, decided). */
  progress?: boolean;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState(filters[0].key);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const needle = query.trim().toLowerCase();
  const count = (key: string) => rows.filter((row) => key === "all" || row.bucket === key).length;
  const shown = rows.filter(
    (row) =>
      (filter === "all" || row.bucket === filter) &&
      (!needle || `${row.title} ${row.detail ?? ""} ${row.party} ${row.app}`.toLowerCase().includes(needle)),
  );
  const open = shown.find((row) => row.key === picked);

  return (
    <MessagesShell
      home={home}
      label={partyLabel}
      search={query}
      onSearch={setQuery}
      placeholder={t("web.requests.search")}
      showDetail={!!open}
      filters={
        <div role="radiogroup" aria-label={t("web.requests.state")} className={cn(segTrack, "flex-wrap")}>
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={segItem(filter === f.key)}
            >
              {f.label}
              {f.key === filters[0].key ? ` · ${count(f.key)}` : ""}
            </button>
          ))}
        </div>
      }
      list={
        shown.length === 0 ? (
          <p className="m-0 px-4 py-10 text-center text-sm text-subtle">{empty}</p>
        ) : (
          shown.map((row) => (
            <button
              key={row.key}
              type="button"
              onClick={() => setPicked(row.key)}
              aria-current={row.key === picked || undefined}
              className={rowClass(row.key === picked)}
            >
              <Initials name={row.party} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="truncate text-sm font-semibold">{row.title}</b>
                  <span className="flex-none text-xs text-subtle">{shortWhen(row.at)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  {/* Who has it, and the app only when it is one: «Платформ» on every row tells nothing. */}
                  <span className="truncate text-[13px] text-subtle">
                    {[row.party, row.app !== t("web.services.platform") && row.app].filter(Boolean).join(" · ")}
                  </span>
                  <State state={row.state} />
                </span>
              </span>
            </button>
          ))
        )
      }
      detail={
        open ? (
          <>
            <MessagesHead
              mark={<Initials name={open.party} />}
              title={open.title}
              sub={
                <>
                  {open.party} · <RelativeTime date={open.at} />
                </>
              }
              end={<State state={open.state} />}
              onBack={() => setPicked("")}
            />
            <div className="min-h-0 flex-1 overflow-y-auto bg-background-subtle p-7">
              <div className="flex max-w-[640px] flex-col gap-5">
                <dl className="m-0 grid gap-5 rounded-[14px] border border-line bg-surface p-6 sm:grid-cols-2">
                  {(
                    [
                      [partyLabel, open.party],
                      [t("web.requests.col.app"), open.app],
                      [t("web.requests.col.when"), <RelativeTime key="at" date={open.at} />],
                      [t("web.requests.col.state"), open.state.label],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={String(label)}>
                      <dt className="mb-1 text-xs text-subtle">{label}</dt>
                      <dd className="m-0 text-[15px] font-semibold text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
                {progress ? <Progress row={open} /> : null}
                {open.detail ? (
                  <p className="m-0 rounded-[14px] border border-line bg-surface p-6 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                    {open.detail}
                  </p>
                ) : null}
                {open.actions || open.open ? (
                  <div className="flex flex-wrap gap-2.5">
                    {open.actions}
                    {open.open ? (
                      <button
                        type="button"
                        onClick={open.open}
                        className="h-11 rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-foreground hover:bg-background-muted"
                      >
                        {t("web.requests.open")}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          <MessagesEmpty icon={<CircleCheck />} title={rows.length ? t("web.requests.pick") : empty} />
        )
      }
    />
  );
}

/** Sent, being handled, decided: where a request one sent has come to. */
function Progress({ row }: { row: RequestRow }) {
  const { t } = useI18n();
  const decided = row.bucket !== "pending";
  const steps = [
    { label: t("web.requests.step.sent"), done: true, current: false },
    { label: t("web.requests.step.handling"), done: decided, current: !decided },
    { label: decided ? row.state.label : t("web.requests.step.decided"), done: decided, current: false },
  ];
  return (
    <section className="rounded-[14px] border border-line bg-surface p-6">
      <h2 className="m-0 mb-4 text-[15px] font-semibold text-foreground">{t("web.requests.progress")}</h2>
      <ol className="m-0 list-none p-0">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-3.5">
            <div className="flex flex-col items-center">
              <span
                aria-hidden
                className={cn(
                  "grid size-6 flex-none place-items-center rounded-full border-2",
                  step.done
                    ? "border-success bg-success text-white"
                    : step.current
                      ? "border-warning bg-surface"
                      : "border-line bg-surface",
                )}
              >
                {step.done ? (
                  <CircleCheck className="size-3.5" />
                ) : step.current ? (
                  <span className="size-2 rounded-full bg-warning" />
                ) : null}
              </span>
              {i < steps.length - 1 ? <span className="min-h-6 w-0.5 flex-1 bg-line" /> : null}
            </div>
            <div className={cn("pb-4 text-sm font-semibold", step.done || step.current ? "text-foreground" : "text-subtle")}>
              {step.label}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function State({ state }: { state: RequestRow["state"] }) {
  return (
    <span
      className={cn(
        state.tone,
        "flex-none rounded-full bg-[var(--tone-soft)] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[var(--tone-ink)]",
      )}
    >
      {state.label}
    </span>
  );
}
