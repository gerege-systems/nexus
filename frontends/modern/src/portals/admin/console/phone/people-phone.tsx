"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The users screen on a phone (the 2026-10 mobile prototype): the four
// filters behind one «Шүүх» button, the search, the people as rows, and a
// sheet with one person's facts and the way to their full page.

import { useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";

import type { Roster } from "@/portals/admin/console/api";
import { PersonSheet, sheetButton } from "@/portals/admin/console/phone/person-sheet";
import { formatMoment, relativeDate } from "@/shared/datetime";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { PhoneCard, PhoneEmpty, PhoneFilter, PhonePageHead, PhonePersonRow, PhoneSearch, type PhoneTag } from "@/shared/phone-ui";
import { initialsOf } from "@/shell/user-menu";
import { Spinner } from "@/components/ui/spinner";

const FILTERS = ["", "verified", "locked", "homeless"] as const;

export default function PeoplePhone({
  roster,
  failure,
  search,
  setSearch,
  filter,
  setFilter,
  offset,
  setOffset,
}: {
  roster: Roster | null;
  failure: string;
  search: string;
  setSearch: (value: string) => void;
  filter: string;
  setFilter: (value: string) => void;
  offset: number;
  setOffset: (value: number) => void;
}) {
  const { t, locale } = useI18n();
  const m = (key: string, params?: Record<string, string>) => t(`cp.m.people.${key}` as TranslationKey, params);
  const [openId, setOpenId] = useState<string | null>(null);
  const people = roster?.people ?? [];
  const open = people.find((person) => person.id === openId);
  const options = FILTERS.map((key) => ({
    key,
    label: t(`cp.filter.${key || "everybody"}` as "cp.filter.everybody"),
    n: roster ? (key ? roster.counts[key] : roster.total) : undefined,
  }));
  // The counts are the whole population's; a search narrows to what came back.
  const shown = search.trim() ? people.length : (options.find((option) => option.key === filter)?.n ?? people.length);
  const page = "h-10 rounded-full border border-line bg-surface px-4 text-[13px] font-bold text-foreground disabled:opacity-40";

  return (
    <>
      <PhonePageHead title={t("cp.section.people")} sub={m("sub")} />
      {failure ? (
        <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
          {failure}
        </p>
      ) : null}
      <PhoneFilter options={options} value={filter} onChange={setFilter} summary={roster ? m("count", { n: String(shown) }) : undefined} />
      <PhoneSearch
        value={search}
        onChange={(value) => {
          setOffset(0);
          setSearch(value);
        }}
        placeholder={t("web.phone.search_people")}
      />
      <PhoneCard>
        {people.map((person) => {
          const tags: PhoneTag[] = [];
          if (!person.active) tags.push({ label: t("cp.state.disabled"), tone: "slate" });
          if (person.locked_until) tags.push({ label: t("cp.state.locked"), tone: "red" });
          if (person.providers > 0) tags.push({ label: `SSO × ${person.providers}`, tone: "slate" });
          return (
            <PhonePersonRow
              key={person.id}
              name={person.name || person.email}
              sub={person.email}
              initials={initialsOf(person.name || person.email)}
              online={person.sessions > 0}
              eid={person.verified}
              tags={tags}
              last={relativeDate(person.last_seen_at ?? undefined, t("cp.state.never"), locale)}
              onClick={() => setOpenId(person.id)}
            />
          );
        })}
        {people.length === 0 ? (
          roster || failure ? (
            <PhoneEmpty icon={<Users />} title={m("empty")} note={m("empty_note")} />
          ) : (
            <p role="status" className="m-0 flex items-center justify-center gap-2 py-8 text-sm text-muted">
              <Spinner size="sm" decorative />
              {t("base.message.loading")}
            </p>
          )
        ) : null}
      </PhoneCard>

      {roster && roster.total > people.length ? (
        <div className="flex items-center justify-between gap-2 text-xs text-subtle">
          <span>{t("cp.message.showing", { shown: String(people.length), total: String(roster.total) })}</span>
          <span className="flex gap-2">
            <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 100))} className={page}>
              {t("cp.action.previous")}
            </button>
            <button type="button" disabled={people.length < 100} onClick={() => setOffset(offset + 100)} className={page}>
              {t("cp.action.next")}
            </button>
          </span>
        </div>
      ) : null}

      {open ? (
        <PersonSheet
          open
          onOpenChange={(next) => !next && setOpenId(null)}
          name={open.name || open.email}
          sub={open.email}
          initials={initialsOf(open.name || open.email)}
          online={open.sessions > 0}
          facts={[
            { label: "e-ID Mongolia", value: open.verified ? m("linked") : m("unlinked"), good: open.verified },
            { label: t("cp.field.organisations"), value: open.organisations },
            { label: t("cp.field.sessions"), value: open.sessions },
            { label: m("last_active"), value: formatMoment(open.last_seen_at) || t("cp.state.never") },
            { label: t("cp.field.created"), value: formatMoment(open.created_at) },
          ]}
        >
          <Link href={`/cp/people/${open.id}`} className={sheetButton.main}>
            {m("details")}
          </Link>
        </PersonSheet>
      ) : null}
    </>
  );
}
