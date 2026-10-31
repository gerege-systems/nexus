"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";

import { cp, type AudienceMember } from "@/features/console/api";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";

type Key = Parameters<ReturnType<typeof useI18n>["t"]>[0];
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, Input, cn } from "@gerege-systems/ui";

/**
 * Who may use one app (PUT /catalog/audience/{id}): everyone, or only the
 * organisations and people picked here. The platform closes it to everyone
 * else — the store, install, the gate and the menu — and keeps their data.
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
  const [restricted, setRestricted] = useState(false);
  const [organisations, setOrganisations] = useState<AudienceMember[]>([]);
  const [people, setPeople] = useState<AudienceMember[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  // The saved audience seeds the form once; the form is the operator's from then on.
  const { loading } = useResource(
    async () => {
      const audience = await cp.appAudience(app.id);
      setRestricted(audience.restricted);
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

  const choice = (value: boolean, label: Key) => (
    <button
      type="button"
      aria-pressed={restricted === value}
      onClick={() => setRestricted(value)}
      className={cn(
        "h-9 flex-1 rounded-full px-4 text-sm font-semibold",
        restricted === value ? "bg-accent-soft text-accent-subtle-foreground" : "text-muted hover:text-foreground",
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
            {choice(false, "cp.apps.audience.everyone")}
            {choice(true, "cp.apps.audience.listed")}
          </div>
          <p className="text-sm text-muted">{t(restricted ? "cp.apps.audience.listed_hint" : "cp.apps.audience.everyone_hint")}</p>
          {restricted && !loading && (
            <>
              <Picker
                label="cp.apps.audience.organisations"
                chosen={organisations}
                onChange={setOrganisations}
                search={async (q) => (await cp.tenants(q)).tenants.map((o) => ({ id: o.id, name: o.name }))}
              />
              <Picker
                label="cp.apps.audience.people"
                chosen={people}
                onChange={setPeople}
                search={async (q) => (await cp.roster(q)).people.map((p) => ({ id: p.id, name: p.name, email: p.email }))}
              />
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

/** The chosen ones as removable chips, and a search that adds to them. */
function Picker({
  label,
  chosen,
  onChange,
  search,
}: {
  label: Key;
  chosen: AudienceMember[];
  onChange: (next: AudienceMember[]) => void;
  search: (q: string) => Promise<AudienceMember[]>;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<AudienceMember[]>([]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setFound([]);
      return;
    }
    const timer = setTimeout(() => {
      search(q)
        .then((list) => setFound(list.slice(0, 8)))
        .catch(() => setFound([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, search]);

  const taken = new Set(chosen.map((m) => m.id));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-foreground">
        {t(label)} <span className="font-mono text-xs text-muted">{chosen.length}</span>
      </legend>
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chosen.map((member) => (
            <li
              key={member.id}
              className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-1 ps-3 pe-1 text-sm text-accent-subtle-foreground"
            >
              {member.name || member.email}
              <button
                type="button"
                aria-label={t("cp.apps.audience.remove", { name: member.name || member.email || "" })}
                onClick={() => onChange(chosen.filter((m) => m.id !== member.id))}
                className="grid size-6 place-items-center rounded-full hover:bg-surface"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input
        label={t("cp.apps.audience.search")}
        hideLabel
        placeholder={t("cp.apps.audience.search")}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {found.length > 0 && (
        <ul className="overflow-hidden rounded-lg border border-line">
          {found.map((member) => (
            <li key={member.id} className="border-t border-line first:border-t-0">
              <button
                type="button"
                disabled={taken.has(member.id)}
                onClick={() => {
                  onChange([...chosen, member]);
                  setQuery("");
                }}
                className="flex w-full flex-col items-start px-3 py-2 text-start text-sm hover:bg-background-muted disabled:opacity-50"
              >
                <span className="font-semibold text-foreground">{member.name || member.email}</span>
                {member.email && member.name ? <span className="text-xs text-muted">{member.email}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
