"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// What a row of «Анхаарах» says (c1, c2, c6): its icon, its name and one line — who, how long it waited.

import type { ReactNode } from "react";
import {
  Activity,
  ArrowUp,
  CodeXml,
  Database,
  GitPullRequestArrow,
  KeyRound,
  Package,
  Plug,
  Rocket,
  Server,
  TriangleAlert,
} from "lucide-react";

import type { Overview } from "../api";
import { jobName } from "../cp-jobs";
import { partTone, type HealthPart, type Subject } from "./attention-data";
import { ago, before, k, pct, type T } from "./kit";

export type RowText = { icon: ReactNode; name: string; line: string };

export function rowOf(t: T, s: Subject, h: Overview | null): RowText {
  switch (s.kind) {
    case "rp":
      return { icon: <KeyRound />, name: t(k("cp.x.rp")), line: t(k("cp.x.waited"), { who: s.ref.org_name, n: ago(t, s.since) }) };
    case "alert":
      return { icon: <TriangleAlert />, name: s.ref.summary || s.ref.name, line: t(k("cp.x.started"), { n: before(t, s.since) }) };
    case "start": {
      const left = s.ref.items.filter((i) => i.required && !i.done).length;
      return {
        icon: <Rocket />,
        name: t(k("cp.x.start")),
        line: left ? t(k("cp.x.steps_left"), { n: String(left) }) : t(k("cp.x.start_ready")),
      };
    }
    case "package":
      return {
        icon: <Package />,
        name: t(k(s.ref.status === "FAILED" ? "cp.x.pkg_failed" : "cp.x.pkg_held"), { name: s.ref.slug }),
        line: s.ref.status === "FAILED" ? s.ref.failed_version : s.ref.desired_version,
      };
    case "update":
      return { icon: <GitPullRequestArrow />, name: t(k("cp.x.update")), line: s.ref.title };
    case "health":
      return h ? partRow(t, s.ref, h) : { icon: <Activity />, name: "", line: "" };
  }
}

export function worstExternal(h: Overview) {
  const rank = (state: string) => (state === "red" ? 2 : state === "amber" ? 1 : 0);
  return [...h.external].sort((a, b) => rank(b.state) - rank(a.state))[0];
}

function partRow(t: T, part: HealthPart, h: Overview): RowText {
  const tone = partTone(h, part);
  switch (part) {
    case "api":
      return {
        icon: <Activity />,
        name: t(k(tone === "r" ? "cp.x.api_errors" : tone === "y" ? "cp.x.api_slow" : "cp.x.api")),
        line: h.api.read
          ? t(k("cp.x.api_line"), { rps: String(Math.round(h.api.requests_per_second)), err: pct(h.api.error_rate) })
          : t(k("cp.x.not_measured")),
      };
    case "external": {
      const w = worstExternal(h);
      if ((tone === "r" || tone === "y") && w)
        return {
          icon: <TriangleAlert />,
          name: t(k(w.error_rate > 0.01 ? "cp.x.ext_errors" : "cp.x.ext_slow"), { name: w.system }),
          line: t(k("cp.x.ext_theirs")),
        };
      return { icon: <Plug />, name: t(k("cp.x.external")), line: h.external.map((e) => e.system).join(", ") || t(k("cp.x.not_measured")) };
    }
    case "infra": {
      const bad = h.infra.find((i) => i.state !== "green" && i.measured);
      return {
        icon: <Server />,
        name: bad ? t(k("cp.x.infra_bad"), { name: bad.name }) : t(k(tone === "y" ? "cp.x.infra_warn" : "cp.x.infra")),
        line:
          h.infra
            .filter((i) => i.measured)
            .slice(0, 2)
            .map((i) => `${i.name} ${Math.round(i.value)}${i.unit}`)
            .join(" · ") || t(k("cp.x.not_measured")),
      };
    }
    case "jobs": {
      const failed = h.background.filter((b) => !b.ok);
      const last = h.background
        .map((b) => b.last_run ?? "")
        .sort()
        .pop();
      return {
        icon: <CodeXml />,
        name: t(k(failed.length ? "cp.x.jobs_failed" : tone === "y" ? "cp.x.jobs_orgs" : "cp.x.jobs")),
        line: failed.length ? failed.map((b) => jobName(b.name, t)).join(", ") : last ? t(k("cp.x.last_ran"), { n: before(t, last) }) : "",
      };
    }
    case "backups": {
      const b = h.backups;
      if (!b.read || !b.configured) return { icon: <Database />, name: t(k("cp.x.backups")), line: t(k("cp.x.backups_off")) };
      if (tone === "r")
        return { icon: <Database />, name: t(k("cp.x.backups_failed")), line: t(k("cp.x.last_ran"), { n: before(t, b.last_backup_at) }) };
      if (tone === "y")
        return {
          icon: <Database />,
          name: t(k("cp.x.restore_untested")),
          line: b.last_restore_test_at ? t(k("cp.x.passed"), { n: before(t, b.last_restore_test_at) }) : t(k("cp.x.never")),
        };
      return { icon: <Database />, name: t(k("cp.x.backups")), line: t(k("cp.x.last_ran"), { n: before(t, b.last_backup_at) }) };
    }
    case "version":
      return {
        icon: <ArrowUp />,
        name: t(k(tone === "y" ? "cp.x.catalog_stale" : "cp.x.version")),
        line: h.version.release || h.version.platform,
      };
  }
}
