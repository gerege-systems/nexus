"use client";

/**
 * Everybody with an account on this deployment.
 *
 * The help desk searches: type three characters, act on one person. That is
 * the right shape for "somebody rang up" and the wrong one for every question
 * about the population — how many accounts there are, how many can actually
 * sign in, who is in no organisation at all. Those are asked of the whole list
 * or not at all, so this screen counts first and lists second.
 */

import React, { useCallback, useEffect, useState } from "react";
import { Users } from "lucide-react";
import Link from "next/link";

import { cp, type Roster } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import Stat from "@/portals/admin/console/stat";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoment } from "@/shared/datetime";
import { useUrlState } from "@/shared/hooks/url-state";
import { usePhone } from "@/shared/hooks/use-phone";
import PeoplePhone from "@/portals/admin/console/phone/people-phone";

const FILTERS = ["", "verified", "locked", "homeless"] as const;

export default function People() {
  const { t } = useI18n();
  const [roster, setRoster] = useState<Roster | null>(null);
  // Хайлт, шүүлтүүр, байрлал гурвуулаа хаягт: refresh хийхэд алдагдахгүй,
  // back нь шүүлтүүрийг буцаана, линк нь ижил жагсаалт нээнэ.
  const [urlState, setUrlState] = useUrlState({ q: "", filter: "", offset: "0" });
  const [search, setSearch] = useState(urlState.q);
  const filter = urlState.filter;
  const setFilter = (which: string) => setUrlState({ filter: which, offset: "0" });
  const offset = Number(urlState.offset) || 0;
  const setOffset = (from: number) => setUrlState({ offset: String(from) });
  const [failure, setFailure] = useState("");

  const load = useCallback(
    async (query: string, which: string, from: number, signal: AbortSignal) => {
      try {
        const next = await cp.roster(query, which, from);
        // A reply to a search the operator has already typed past must not
        // overwrite the one they are looking at.
        if (signal.aborted) return;
        setRoster(next);
        setFailure("");
      } catch (error) {
        if (signal.aborted) return;
        setFailure(describeError(error, t));
      }
    },
    [t],
  );

  useEffect(() => {
    // Бичихэд хайлт нь 250ms хүлээнэ — үсэг бүрт нэг хүсэлт биш.
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setUrlState({ q: search });
      void load(search, filter, offset, controller.signal);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [load, search, filter, offset, setUrlState]);

  const people = roster?.people ?? [];
  if (usePhone()) return <PeoplePhone {...{ roster, failure, search, setSearch, filter, setFilter, offset, setOffset }} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
          <Users className="w-6 h-6 text-accent" />
          {t("cp.section.people")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("cp.hint.people")}</p>
      </div>

      {failure && (
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {failure}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={t("cp.metric.people")} value={roster?.total} />
        <Stat label={t("cp.metric.verified")} value={roster?.counts.verified} />
        <Stat label={t("cp.metric.signed_in")} value={roster?.counts.signed_in} />
        <Stat label={t("cp.metric.homeless")} value={roster?.counts.homeless} hint={t("cp.hint.homeless")} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-56">
          <Input
            type="search"
            label={t("cp.field.search_people")}
            hideLabel
            value={search}
            onChange={(event) => {
              setOffset(0);
              setSearch(event.target.value);
            }}
            placeholder={t("cp.field.search_people")}
          />
        </div>
        {FILTERS.map((option) => (
          <button
            key={option || "all"}
            type="button"
            onClick={() => setFilter(option)}
            className={`rounded-lg border px-3 py-2 text-sm ${
              filter === option ? "border-accent bg-accent-soft text-accent" : "border-input text-muted hover:bg-surface-hover"
            }`}
          >
            {t(`cp.filter.${option || "everybody"}` as "cp.filter.everybody")}
          </button>
        ))}
      </div>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.section.people")}</h2>
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.person")}</TableHead>
              <TableHead>{t("cp.field.identities")}</TableHead>
              <TableHead>{t("cp.field.organisations")}</TableHead>
              <TableHead>{t("cp.field.sessions")}</TableHead>
              <TableHead>{t("cp.field.last_seen")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((person) => (
              <TableRow key={person.id}>
                <TableCell className="min-w-0">
                  <Link href={`/cp/people/${person.id}`} className="font-medium text-accent hover:underline">
                    {person.name || person.email}
                  </Link>
                  <span className="block text-xs text-muted font-mono truncate">{person.email}</span>
                  {!person.active && <Badge tone="neutral">{t("cp.state.disabled")}</Badge>}
                  {person.locked_until && <Badge tone="danger">{t("cp.state.locked")}</Badge>}
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap gap-1">
                    {person.verified && <Badge tone="success">e-ID</Badge>}
                    {person.providers > 0 && <Badge tone="neutral">SSO × {person.providers}</Badge>}
                    {!person.verified && person.providers === 0 && (
                      <span className="text-xs text-muted">{t("cp.state.password_only")}</span>
                    )}
                  </span>
                </TableCell>
                <TableCell className="tabular-nums">{person.organisations || <span className="text-warning">0</span>}</TableCell>
                <TableCell className="tabular-nums">{person.sessions}</TableCell>
                <TableCell>
                  {formatMoment(person.last_seen_at) || <span className="text-xs text-muted">{t("cp.state.never")}</span>}
                </TableCell>
              </TableRow>
            ))}
            {people.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-foreground-muted">
                  {roster || failure ? (
                    t("cp.message.no_people")
                  ) : (
                    <span role="status" className="inline-flex items-center gap-2">
                      <Spinner size="sm" decorative />
                      {t("base.message.loading")}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {roster && roster.total > people.length && (
        <div className="flex items-center justify-between text-sm text-muted">
          <span>{t("cp.message.showing", { shown: String(people.length), total: String(roster.total) })}</span>
          <span className="flex gap-2">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - 100))}
              className="rounded-lg border border-input px-3 py-1.5 disabled:opacity-40"
            >
              {t("cp.action.previous")}
            </button>
            <button
              type="button"
              disabled={people.length < 100}
              onClick={() => setOffset(offset + 100)}
              className="rounded-lg border border-input px-3 py-1.5 disabled:opacity-40"
            >
              {t("cp.action.next")}
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
