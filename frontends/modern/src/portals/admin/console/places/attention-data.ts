"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Анхаарах»'s one list (esign's console, c1–c6): what waits on an operator and what is wrong, read in one go — the
// platform's health (/health: alerts, the systems it leans on, requests, the server, background jobs, backups, the
// catalogue), e-ID connect applications, getting started while the site is closed, packages held or failed, a core
// update waiting. Each becomes a subject with a tone: red, yellow (waits or is wrong) or green/grey (normal — folded
// into «Бусад бүгд хэвийн»). A read the operator may not make (403) or that fails is left out, never shown as trouble.

import { useCallback, useEffect, useState } from "react";
import { cp, type CorePendingUpdate, type LaunchState, type Overview, type PackageApp, type RPApplication } from "../api";
import { usePoll } from "@/shared/hooks/use-poll";
import type { Tone } from "./kit";

/** One row of the list. `kind` picks its middle and «Одоо»; `ref` is what that kind reads. */
export type Subject =
  | { id: string; tone: Tone; since?: string; kind: "rp"; ref: RPApplication }
  | { id: string; tone: Tone; since?: string; kind: "alert"; ref: Overview["alerts"][number] }
  | { id: string; tone: Tone; since?: string; kind: "start"; ref: LaunchState }
  | { id: string; tone: Tone; since?: string; kind: "package"; ref: PackageApp }
  | { id: string; tone: Tone; since?: string; kind: "update"; ref: CorePendingUpdate }
  | { id: string; tone: Tone; since?: string; kind: "health"; ref: HealthPart };

/** The parts of the platform's health, each one row: normal, folded; wrong, a row of its own. */
export type HealthPart = "api" | "external" | "infra" | "jobs" | "backups" | "version";

export const RESTORE_TEST_DAYS = 30;
const BACKUP_HOURS = 26;
const SLOW_SECONDS = 2;

const hoursSince = (at: string | null | undefined) => (at ? (Date.now() - new Date(at).getTime()) / 3_600_000 : Infinity);

/** A health part's tone, from the answer alone — the same rule the list sorts and the middle explains by. */
export function partTone(h: Overview, part: HealthPart): Tone {
  switch (part) {
    case "api":
      if (!h.api.read) return "n";
      return h.api.error_rate > 0.01 ? "r" : h.api.p95_seconds > SLOW_SECONDS ? "y" : "g";
    case "external":
      if (!h.external.some((e) => e.measured)) return "n";
      return h.external.some((e) => e.state === "red") ? "r" : h.external.some((e) => e.state === "amber") ? "y" : "g";
    case "infra":
      if (!h.infra.some((i) => i.measured) && !h.warnings.length) return "n";
      return h.infra.some((i) => i.state === "red") ? "r" : h.infra.some((i) => i.state === "amber") || h.warnings.length ? "y" : "g";
    case "jobs":
      return h.background.some((b) => !b.ok) ? "r" : h.tenant_trouble.length ? "y" : "g";
    case "backups": {
      const b = h.backups;
      if (!b.read || !b.configured) return "n";
      if (!b.last_ok || hoursSince(b.last_backup_at) > BACKUP_HOURS) return "r";
      return hoursSince(b.last_restore_test_at) > RESTORE_TEST_DAYS * 24 ? "y" : "g";
    }
    case "version":
      return h.catalog.ok || !h.catalog.last_sync_at ? "g" : "y";
  }
}

/** /health as this list reads it: a part an older core (or a stub) leaves out is empty, not a crash of the console. */
export function whole(h: Partial<Overview> | null | undefined): Overview | null {
  if (!h || typeof h !== "object") return null;
  return {
    monitoring: !!h.monitoring,
    grafana_url: h.grafana_url ?? "",
    api: h.api ?? { requests_per_second: 0, error_rate: 0, p95_seconds: 0, read: false },
    external: h.external ?? [],
    infra: h.infra ?? [],
    alerts: h.alerts ?? [],
    background: h.background ?? [],
    tenant_trouble: h.tenant_trouble ?? [],
    backups: {
      read: true,
      configured: false,
      last_backup_at: null,
      last_size_mb: 0,
      last_ok: true,
      last_detail: "",
      last_restore_test_at: null,
      ...h.backups,
    },
    catalog: h.catalog ?? { last_sync_at: null, ok: true, detail: "", apps: [] },
    version: h.version ?? { platform: "", release: "", migration: 0, migration_applied_at: null },
    warnings: h.warnings ?? [],
  };
}

const PARTS: HealthPart[] = ["api", "external", "infra", "jobs", "backups", "version"];

export type Attention = {
  loaded: boolean;
  health: Overview | null;
  /** What waits or is wrong, the most urgent first. */
  open: Subject[];
  /** What is normal, in the design's order (c6). */
  normal: Subject[];
  reload: () => Promise<void>;
};

const order = (a: Subject, b: Subject) =>
  (a.tone === "r" ? 0 : 1) - (b.tone === "r" ? 0 : 1) || (a.since ?? "9").localeCompare(b.since ?? "9");

export function useAttention(on = true): Attention {
  const [health, setHealth] = useState<Overview | null>(null);
  const [rp, setRp] = useState<RPApplication[]>([]);
  const [launch, setLaunch] = useState<LaunchState | null>(null);
  const [packages, setPackages] = useState<PackageApp[]>([]);
  const [update, setUpdate] = useState<CorePendingUpdate | null>(null);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    // Each read on its own: one that throws, even before it is sent, leaves the others.
    const read = <A, D>(call: () => Promise<A>, pick: (x: A) => D, none: D) =>
      Promise.resolve()
        .then(call)
        .then(pick, () => none);
    const [h, r, l, p, u] = await Promise.all([
      read(() => cp.health(), whole, null),
      read(
        () => cp.rpApplications("PENDING"),
        (x) => x?.applications ?? [],
        [] as RPApplication[],
      ),
      read(
        () => cp.launch(),
        (x) => (Array.isArray(x?.items) ? x : null),
        null,
      ),
      read(
        () => cp.packages(),
        (x) => x?.packages ?? [],
        [] as PackageApp[],
      ),
      read(
        () => cp.coreUpdates(),
        (x) => (x?.configured && !x.github_error ? (x.pending ?? null) : null),
        null,
      ),
    ]);
    setHealth(h);
    setRp(r);
    setLaunch(l);
    setPackages(p);
    setUpdate(u);
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (on) void reload();
  }, [on, reload]);
  // The health a minute apart; not while the tab is hidden (shared/hooks/use-poll).
  usePoll(
    () =>
      void cp.health().then(
        (x) => setHealth(whole(x)),
        () => {},
      ),
    60_000,
    on && loaded,
  );

  const all: Subject[] = [
    ...rp.map((a): Subject => ({ id: `rp-${a.id}`, kind: "rp", tone: "y", since: a.created_at, ref: a })),
    ...(launch && !launch.launched ? [{ id: "start", kind: "start", tone: "y", ref: launch } as Subject] : []),
    ...packages
      .filter((p) => p.status === "FAILED" || p.status === "HELD")
      .map((p): Subject => ({
        id: `pkg-${p.app_id}`,
        kind: "package",
        tone: p.status === "FAILED" ? "r" : "y",
        since: p.updated_at,
        ref: p,
      })),
    ...(update ? [{ id: "update", kind: "update", tone: "y", since: update.created_at, ref: update } as Subject] : []),
    ...(health?.alerts ?? [])
      .filter((a) => !a.silenced)
      .map((a): Subject => ({
        id: `alert-${a.name}-${a.starts_at}`,
        kind: "alert",
        tone: a.severity === "critical" || a.severity === "page" ? "r" : "y",
        since: a.starts_at,
        ref: a,
      })),
    ...(health ? PARTS.map((part): Subject => ({ id: part, kind: "health", tone: partTone(health, part), ref: part })) : []),
  ];
  return {
    loaded,
    health,
    open: all.filter((s) => s.tone === "r" || s.tone === "y").sort(order),
    normal: all.filter((s) => s.tone === "g" || s.tone === "n"),
    reload,
  };
}
