"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A request's row and its page in «Мессеж» › «Хүсэлт» (features/messages/requests): asked of the workspace
// and asked by it alike, every row saying where it came from and went (docs/REQUESTS.md); no tab per app.

import Link from "next/link";
import { CircleCheck } from "lucide-react";

import { RelativeTime, cn } from "@gerege-systems/ui";
import { Initials, MessagesHead, rowClass, shortWhen } from "@/shared/messages-shell";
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

export type RequestRow = {
  key: string;
  at: string;
  title: string;
  detail?: string;
  /** Who it is from (asked of you) or to (sent): an organisation, a person. */
  party: string;
  /** The app it came through, or the platform. */
  app: string;
  /** Its state as text, in a tone (tone-amber, tone-teal…). */
  state: { label: string; tone: string };
  /** pending, done or declined. */
  bucket: string;
  open?: () => void;
  actions?: React.ReactNode;
  /** A page of its own for the row (a details share's card): drawn under the head instead of the facts. */
  panel?: React.ReactNode;
};

/** A request in «Мессеж»'s list: what, who and which way («Ирсэн», «Илгээсэн»), when, and its state. */
export function RequestEntry({ row, sent, on, onPick }: { row: RequestRow; sent: boolean; on: boolean; onPick: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onPick} aria-current={on || undefined} className={rowClass(on)}>
      <Initials name={row.party} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-2">
          <b className="truncate text-sm font-semibold">{row.title}</b>
          <span className="flex-none text-xs text-subtle">{shortWhen(row.at)}</span>
        </span>
        <span className="flex items-center justify-between gap-2">
          {/* Which way, who, and the app only when it is one: «Платформ» on every row tells nothing. */}
          <span className="truncate text-[13px] text-subtle">
            {[t(sent ? "messages.request.sent" : "messages.request.received"), row.party, row.app !== t("web.services.platform") && row.app]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <State state={row.state} />
        </span>
      </span>
    </button>
  );
}

/**
 * The request picked, on the right: who it is from (or to), the app, when and its state, how far it has come
 * when it was sent, what was answered, and what can be done with it here.
 */
export function RequestDetail({ row, sent, onBack }: { row: RequestRow; sent: boolean; onBack: () => void }) {
  const { t } = useI18n();
  return (
    <>
      <MessagesHead
        mark={<Initials name={row.party} />}
        title={row.title}
        sub={
          <>
            {row.party} · <RelativeTime date={row.at} />
          </>
        }
        end={<State state={row.state} />}
        onBack={onBack}
      />
      <div className="min-h-0 flex-1 overflow-y-auto bg-background-subtle p-7">
        {row.panel ? <div className="max-w-[640px]">{row.panel}</div> : null}
        <div className={cn("flex max-w-[640px] flex-col gap-5", row.panel && "hidden")}>
          <dl className="m-0 grid gap-5 rounded-[14px] border border-line bg-surface p-6 sm:grid-cols-2">
            {(
              [
                [t(sent ? "web.requests.col.to" : "web.requests.col.from"), row.party],
                [t("web.requests.col.app"), row.app],
                [t("web.requests.col.when"), <RelativeTime key="at" date={row.at} />],
                [t("web.requests.col.state"), row.state.label],
              ] as const
            ).map(([label, value]) => (
              <div key={String(label)}>
                <dt className="mb-1 text-xs text-subtle">{label}</dt>
                <dd className="m-0 text-[15px] font-semibold text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          {sent ? <Progress row={row} /> : null}
          {row.detail ? (
            <p className="m-0 rounded-[14px] border border-line bg-surface p-6 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {withFieldLinks(row.detail)}
            </p>
          ) : null}
          {row.actions || row.open ? (
            <div className="flex flex-wrap gap-2.5">
              {row.actions}
              {row.open ? (
                <button
                  type="button"
                  onClick={row.open}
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

/** A profile detail's code in a request (person.phone_alt, org.address.line — a contract's missing details). */
const FIELD_CODE = /\b((?:person|org)\.[a-z0-9_]+(?:\.[a-z0-9_]+)*)\b/g;

/**
 * A request's text with each detail code it names as a link to that detail's own editor (`?edit=`): a person's
 * on their profile, an organisation's on its settings. Pressed, the editor opens, and what is saved there is
 * what the asker's draft takes in.
 */
function withFieldLinks(detail: React.ReactNode): React.ReactNode {
  if (typeof detail !== "string" || !FIELD_CODE.test(detail)) return detail;
  FIELD_CODE.lastIndex = 0;
  return detail.split(FIELD_CODE).map((part, i) =>
    i % 2 === 1 ? (
      <Link
        key={i}
        href={`${part.startsWith("org.") ? "/settings/general" : "/account/profile"}?edit=${encodeURIComponent(part)}`}
        className="mx-0.5 inline-flex items-center rounded-full border border-line bg-background-muted px-2.5 py-0.5 font-mono text-[13px] font-semibold text-accent no-underline hover:border-accent"
      >
        {part}
      </Link>
    ) : (
      part
    ),
  );
}
