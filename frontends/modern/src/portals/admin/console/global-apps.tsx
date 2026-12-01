"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { useAction } from "@/portals/admin/console/action";
import { cp, type StoreApp } from "@/portals/admin/console/api";
import { StoreCards, type StoreCard } from "@/portals/admin/console/store-cards";
import type { ViewMode } from "@/features/store/app-card";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";

export type KindFilter = "all" | StoreApp["kind"];

/** Whether an app passes the App Store's search box and kind filter. */
export function storeMatch(app: { name: string; description: string; kind: string }, search: string, kind: KindFilter) {
  const q = search.toLowerCase();
  return (kind === "all" || app.kind === kind) && (!q || `${app.name} ${app.description}`.toLowerCase().includes(q));
}

/** A kind's label: the console's own, or an organisation's. */
export const kindLabel = (kind: StoreApp["kind"]) => (kind === "console" ? "cp.apps.kind.console" : "cp.field.organisation");

/**
 * The Global tab: every app of the catalogue the sync holds, searched here —
 * the registry serves nothing but its signed document. An operator adds an app
 * to the local store; what is already there says so.
 */
export function GlobalApps({ search, kind, view }: { search: string; kind: KindFilter; view: ViewMode }) {
  const { t } = useI18n();
  const action = useAction();
  const [message, setMessage] = useState<{ type: "success" | "danger"; text: string } | null>(null);
  const { data, loading, reload } = useResource(async () => (await cp.globalApps()).apps, {
    initial: [] as StoreApp[],
    onError: (error) => setMessage({ type: "danger", text: describeError(error, t) }),
  });

  const cards: StoreCard[] = data
    .filter((app) => storeMatch(app, search, kind))
    .map((app) => ({
      id: app.id,
      icon: "package",
      name: app.name,
      category: t(kindLabel(app.kind)),
      description: app.description,
      version: <span className="text-xs bg-surface-2 text-muted font-semibold px-2 py-0.5 rounded">v{app.version}</span>,
      actions: () =>
        app.local ? (
          <Badge tone="neutral">{t("cp.apps.local.in")}</Badge>
        ) : (
          <Button
            type="button"
            leadingIcon={<Plus />}
            onClick={() =>
              action.run({
                title: `${t("cp.apps.local.add")}: ${app.name}`,
                perform: () => cp.addLocalApp(app.id),
                onDone: () => {
                  setMessage({ type: "success", text: t("cp.apps.message.added", { app: app.name }) });
                  void reload();
                },
              })
            }
          >
            {t("cp.apps.local.add")}
          </Button>
        ),
    }));

  return (
    <>
      {message && (
        <Alert variant={message.type} onDismiss={() => setMessage(null)} live dismissible>
          {message.text}
        </Alert>
      )}
      <StoreCards cards={cards} view={view} loading={loading} />
      {action.dialog}
    </>
  );
}
