"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A request's row and its card in «Мессеж» (features/messages/requests): asked of the workspace
// and asked by it alike, every row saying where it came from and went (docs/REQUESTS.md); no tab per app.

import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { RelativeTime } from "@/components/ui/relative-time";
import { cn } from "@/lib/utils";
import { Face, shortWhen } from "@/shared/messages-shell";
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

/**
 * A request in «Мессеж»'s list, as a conversation's row (one list, one style): the party's face and name, when,
 * what was asked and which way («Ирсэн», «Илгээсэн»), and its state as the row's tag.
 */
export function RequestEntry({ row, sent, on, onPick }: { row: RequestRow; sent: boolean; on: boolean; onPick: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onPick}
      aria-current={on || undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-start text-foreground outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring",
        on && "bg-accent-soft hover:bg-accent-soft",
      )}
    >
      {/* Inactive (2026-11-14): a request is no conversation yet, so its face and name are greyed. */}
      <Face name={row.party} size={40} className="opacity-50 grayscale" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <b className="min-w-0 flex-1 truncate text-[16px] font-medium text-subtle">{row.party}</b>
          <span className="flex-none text-[13px] text-subtle">{shortWhen(row.at)}</span>
        </span>
        {/* Two lines, as a conversation's: what was asked, its state at the line's end. */}
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[14px] text-subtle">
            {t(sent ? "messages.request.sent" : "messages.request.received")}: {row.title}
          </span>
          <span className="flex flex-none">
            <State state={row.state} />
          </span>
        </span>
      </span>
    </button>
  );
}

/**
 * The request picked, as a conversation (2026-11-14: no page of its own): the party's head, and the request one
 * card in it — what, the app, when, its state and how far it has come, what was answered, what can be done.
 */
export function RequestDetail({ row, sent, onBack }: { row: RequestRow; sent: boolean; onBack: () => void }) {
  const { t } = useI18n();
  const platform = row.app === t("web.services.platform");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-[64px] flex-none items-center gap-3 border-b border-line px-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <IconButton
          className="md:hidden"
          variant="ghost"
          size="sm"
          aria-label={t("messages.action.back")}
          icon={<ArrowLeft className="size-4" />}
          onClick={onBack}
        />
        <Face name={row.party} size={40} />
        <div className="min-w-0 flex-1">
          <h2 className="m-0 truncate text-[15px] font-semibold text-foreground">{row.party}</h2>
          <p className="m-0 truncate text-xs text-subtle">{row.title}</p>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface px-4 py-4">
        {row.panel ? (
          <div className="my-3 max-w-[560px]">{row.panel}</div>
        ) : (
          <section
            className={cn(
              "my-3 flex w-full max-w-[560px] min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-4",
              sent && "self-end",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <b className="block text-[15px] text-foreground">{row.title}</b>
                <span className="block text-[13px] text-subtle">
                  {[t(sent ? "messages.request.sent" : "messages.request.received"), !platform && row.app].filter(Boolean).join(" · ")} ·{" "}
                  <RelativeTime date={row.at} />
                </span>
              </div>
              <State state={row.state} />
            </div>
            {sent ? <Progress row={row} /> : null}
            {row.detail ? (
              <p className="m-0 text-sm leading-relaxed whitespace-pre-wrap text-foreground">{withFieldLinks(row.detail)}</p>
            ) : null}
            {row.actions || row.open ? (
              <div className="flex flex-wrap gap-2">
                {row.actions}
                {row.open ? (
                  <Button variant="secondary" size="sm" onClick={row.open}>
                    {t("web.requests.open")}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </section>
        )}
      </div>
    </div>
  );
}

/** Sent, being handled, decided: where a request one sent has come to, on one line inside its card. */
function Progress({ row }: { row: RequestRow }) {
  const { t } = useI18n();
  const decided = row.bucket !== "pending";
  const steps = [
    { label: t("web.requests.step.sent"), done: true, current: false },
    { label: t("web.requests.step.handling"), done: decided, current: !decided },
    { label: decided ? row.state.label : t("web.requests.step.decided"), done: decided, current: false },
  ];
  return (
    <ol aria-label={t("web.requests.progress")} className="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1.5 p-0">
      {steps.map((step, i) => (
        <li key={i} className="flex min-w-0 items-center gap-2">
          {i ? <span aria-hidden className={cn("h-0.5 w-5 flex-none", step.done || step.current ? "bg-success" : "bg-line")} /> : null}
          <span
            aria-hidden
            className={cn(
              "grid size-5 flex-none place-items-center rounded-full border-2",
              step.done ? "border-success bg-success text-white" : step.current ? "border-warning bg-surface" : "border-line bg-surface",
            )}
          >
            {step.done ? (
              <Check className="size-3" strokeWidth={3} />
            ) : step.current ? (
              <span className="size-1.5 rounded-full bg-warning" />
            ) : null}
          </span>
          <span className={cn("truncate text-[13px] font-semibold", step.done || step.current ? "text-foreground" : "text-subtle")}>
            {step.label}
          </span>
        </li>
      ))}
    </ol>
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
        href={`${part.startsWith("org.") ? "/org/settings/general" : "/account/profile"}?edit=${encodeURIComponent(part)}`}
        className="mx-0.5 inline-flex items-center rounded-full border border-line bg-background-muted px-2.5 py-0.5 font-mono text-[13px] font-semibold text-accent no-underline hover:border-accent"
      >
        {part}
      </Link>
    ) : (
      part
    ),
  );
}
