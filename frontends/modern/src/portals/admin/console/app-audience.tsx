"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useId, useState } from "react";

import { cp, type AudienceMember } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";

type Key = Parameters<ReturnType<typeof useI18n>["t"]>[0];
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Who may use one app (PUT /catalog/audience/{id}): everyone, only the
 * organisations and people picked here, or everyone with the app installed
 * and not theirs to remove (core). The platform closes a listed app to
 * everyone else — the store, install, the gate and the menu — and keeps their data.
 */
export default function AppAudienceDialog({
  app,
  onClose,
  onSaved,
}: {
  app: { id: string; name: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  // "core" is everyone's and installed for everyone; "listed" keeps it to the pickers below.
  const [reach, setReach] = useState<"everyone" | "listed" | "core">("everyone");
  const restricted = reach === "listed";
  const [organisations, setOrganisations] = useState<AudienceMember[]>([]);
  const [people, setPeople] = useState<AudienceMember[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  // The saved audience seeds the form once; the form is the operator's from then on.
  const { loading } = useResource(
    async () => {
      const audience = await cp.appAudience(app.id);
      setReach(audience.core ? "core" : audience.restricted ? "listed" : "everyone");
      setOrganisations(audience.organisations);
      setPeople(audience.people);
      return audience;
    },
    { initial: null, onError: (error) => setFailure(describeError(error, t)) },
  );

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.setAppAudience(app.id, {
        core: reach === "core",
        restricted,
        organisation_ids: organisations.map((o) => o.id),
        person_ids: people.map((p) => p.id),
      });
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  const choice = (value: typeof reach, label: Key) => (
    <button
      type="button"
      aria-pressed={reach === value}
      onClick={() => setReach(value)}
      className={cn(
        "h-9 flex-1 rounded-full px-4 text-sm font-semibold",
        reach === value ? "bg-accent-soft text-accent-subtle-foreground" : "text-muted hover:text-foreground",
      )}
    >
      {t(label)}
    </button>
  );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {t("cp.apps.audience.title")} — {app.name}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="flex gap-1 rounded-full border border-line bg-surface p-1" role="group" aria-label={t("cp.apps.audience.title")}>
            {choice("everyone", "cp.apps.audience.everyone")}
            {choice("listed", "cp.apps.audience.listed")}
            {choice("core", "cp.apps.audience.core")}
          </div>
          <p className="text-sm text-muted">{t(`cp.apps.audience.${reach}_hint`)}</p>
          {restricted && !loading && (
            <>
              <Picker label="cp.apps.audience.organisations" chosen={organisations} onChange={setOrganisations} list={listOrganisations} />
              <Picker label="cp.apps.audience.people" chosen={people} onChange={setPeople} list={listPeople} />
            </>
          )}
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy} disabled={loading}>
              {t("cp.apps.audience.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// The registered organisations and people, narrowed by what is typed (the
// console's own lists, GET /tenants and GET /people/roster). Outside the
// component so the effect that reads them runs once per query, not per render.
const listOrganisations = async (q: string) => (await cp.tenants(q)).tenants.map((o) => ({ id: o.id, name: o.name, email: o.slug }));
const listPeople = async (q: string) => (await cp.roster(q)).people.map((p) => ({ id: p.id, name: p.name, email: p.email }));

/** The registered list to pick from, a checkbox each, the chosen ones first; typing narrows it. */
function Picker({
  label,
  chosen,
  onChange,
  list,
}: {
  label: Key;
  chosen: AudienceMember[];
  onChange: (next: AudienceMember[]) => void;
  list: (q: string) => Promise<AudienceMember[]>;
}) {
  const { t } = useI18n();
  const id = useId();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<AudienceMember[] | null>(null);

  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        list(query.trim())
          .then((rows) => live && setFound(rows))
          .catch(() => live && setFound([])),
      query ? 250 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, list]);

  const taken = new Set(chosen.map((m) => m.id));
  const rows = [...chosen, ...(found ?? []).filter((m) => !taken.has(m.id))];
  const toggle = (member: AudienceMember) =>
    onChange(taken.has(member.id) ? chosen.filter((m) => m.id !== member.id) : [...chosen, member]);
  return (
    <FieldSet className="gap-2">
      <FieldLegend variant="label" className="mb-0 font-semibold text-foreground">
        {t(label)} <span className="font-mono text-xs text-muted">{chosen.length}</span>
      </FieldLegend>
      <Field>
        <FieldLabel htmlFor={`${id}-search`} className="sr-only">
          {t("cp.apps.audience.search")}
        </FieldLabel>
        <Input
          id={`${id}-search`}
          placeholder={t("cp.apps.audience.search")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </Field>
      <ul className="max-h-48 overflow-y-auto rounded-lg border border-line">
        {found === null ? (
          <li className="px-3 py-2 text-sm text-muted">…</li>
        ) : rows.length === 0 ? (
          <li className="px-3 py-2 text-sm text-muted">{t("cp.apps.audience.nothing")}</li>
        ) : (
          rows.map((member) => (
            <li key={member.id} className="border-t border-line first:border-t-0">
              <Field orientation="horizontal" className="px-3 py-2 text-sm hover:bg-background-muted">
                <Checkbox id={`${id}-${member.id}`} checked={taken.has(member.id)} onCheckedChange={() => toggle(member)} />
                <FieldLabel htmlFor={`${id}-${member.id}`} className="flex min-w-0 cursor-pointer flex-col items-start gap-0">
                  <span className="truncate font-semibold text-foreground">{member.name || member.email}</span>
                  {member.email && member.name ? <span className="truncate text-xs text-muted">{member.email}</span> : null}
                </FieldLabel>
              </Field>
            </li>
          ))
        )}
      </ul>
    </FieldSet>
  );
}
