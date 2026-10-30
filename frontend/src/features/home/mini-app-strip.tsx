"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import "@/shared/i18n/apps/miniapp";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Card, cn } from "@gerege-systems/ui";
import { Blocks, ChevronRight } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { miniappApi, type PublicApp } from "@/features/miniapp/api/miniapp";
import { appear } from "@/features/landing/motion/appear";
import { AppIcon } from "@/features/miniapp/parts";
import { AppSheet } from "@/features/miniapp/person/app-sheet";
import { PERSON_SCREENS } from "@/shared/person-screens";

/**
 * The person's mini apps on their home: a row of icons that open into the
 * launcher's own sheet (src/features/miniapp/person/AppSheet) — consent asked
 * in this shell, stacked over the sheet when the app wants something
 * personal — with the way to the full launcher.
 *
 * Loaded on demand (next/dynamic) and only when GET /person/apps says the
 * person holds the platform, so a deployment without it never fetches this
 * chunk, its dictionary, or /miniapp/apps. Any answer that is not a list —
 * 503 (switched off), 403, a failure — leaves the section out: the home
 * around it does not depend on it, and the launcher itself explains those
 * states where a person went looking for them.
 */
export default function MiniAppStrip({ limit, index = 0 }: { limit?: number; index?: number }) {
  const { t } = useI18n();
  const [apps, setApps] = useState<PublicApp[] | null>(null);
  const [selected, setSelected] = useState<PublicApp | null>(null);

  useEffect(() => {
    let alive = true;
    miniappApi
      .personApps()
      .then((answer) => alive && setApps(answer.apps || []))
      .catch(() => alive && setApps([]));
    return () => {
      alive = false;
    };
  }, []);

  if (!apps || apps.length === 0) return null;

  const shown = limit ? apps.slice(0, limit) : apps;
  const anim = appear(index);

  function changed(app: PublicApp) {
    setApps((current) => (current || []).map((candidate) => (candidate.slug === app.slug ? app : candidate)));
    setSelected((current) => (current && current.slug === app.slug ? app : current));
  }

  return (
    <Card padding="none" className={cn(anim.className)} style={anim.style}>
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Blocks className="size-4 text-muted" aria-hidden />
          {t("miniapp.person.title")}
        </h2>
        <Link
          href={PERSON_SCREENS.miniapp}
          className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t("home.see_all")}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="grid grid-cols-3 gap-2 p-4 sm:grid-cols-4 lg:grid-cols-6">
        {shown.map((app, i) => {
          const tile = appear(i);
          return (
            <li key={app.slug} className={tile.className} style={tile.style}>
              <button
                type="button"
                onClick={() => setSelected(app)}
                aria-label={t("miniapp.person.open_details", { name: app.name })}
                className={cn(
                  "motion-press flex w-full flex-col items-center gap-2 rounded-xl p-2 text-center hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2",
                  app.status === "maintenance" && "opacity-75",
                )}
              >
                <span className="relative">
                  <AppIcon name={app.name} iconUrl={app.icon_url} accent={app.accent_color} size={52} />
                  {app.connected ? (
                    <span aria-hidden className="absolute -end-1 -bottom-1 size-3.5 rounded-full border-2 border-surface bg-success" />
                  ) : null}
                </span>
                <span className="w-full truncate text-xs font-medium text-foreground">{app.name}</span>
                {app.testing ? (
                  <Badge variant="subtle" tone="info" className="text-[0.625rem]">
                    {t("miniapp.person.testing")}
                  </Badge>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      <AppSheet app={selected} onClose={() => setSelected(null)} onChange={changed} />
    </Card>
  );
}
