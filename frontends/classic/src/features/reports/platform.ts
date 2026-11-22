/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The platform's own reports (2026-11-22): what the core already knows about an organisation — its people and roles,
// its apps, what was done in it, who asks to join — read from the core's own API and drawn by the reports screen as
// any app's report is. No reports module needed: the runner (/reports) is a distribution's app; where it is, its
// reports come after these. Run here, in the browser; exported as CSV (Excel opens it).

import { request } from "../../shared/api/client";
import type { ReportColumn, ReportGroup, ReportMetadata, ReportResult } from "./api";

type Row = Record<string, unknown>;
/** `allowed`: whether this person may read what the report reads, as the server answers it (the menus are the role's). */
type PlatformReport = { meta: ReportMetadata; run: () => Promise<Row[]>; allowed?: () => Promise<boolean> };

// Whether a read is this person's, without its body: the server's own answer to the role.
const opens = (path: string) =>
  request(path).then(
    () => true,
    () => false,
  );

const APP = "nexus.platform";
const col = (key: string, mn: string, en: string, kind: ReportColumn["kind"] = "text", extra: Partial<ReportColumn> = {}) => ({
  key,
  titles: { mn, en },
  kind,
  ...extra,
});
const yes = (on: boolean) => (on ? "✓" : "");

type Overview = {
  roles: Array<{ code: string; name: string }>;
  members: Array<{ name: string; email: string; is_admin: boolean; roles: string[] }>;
};
type Installed = Array<{
  name: string;
  installed_version: string;
  status: string;
  enabled: boolean;
  installed_at: string;
  update_available: boolean;
  core: boolean;
}>;
type Dashboard = {
  actions_by_month: number[];
  activity: Array<{ action: string; target_type: string; created_at: string; user: string }>;
};
type Joins = { requests: Array<{ name: string; email: string; status: string; created_at: string }> };

const REPORTS: PlatformReport[] = [
  {
    meta: {
      key: "platform.members",
      app: APP,
      titles: { mn: "Ажилтан ба дүр", en: "People and roles" },
      params: [],
      columns: [col("name", "Нэр", "Name"), col("email", "Имэйл", "Email"), col("admin", "Админ", "Admin"), col("roles", "Дүр", "Roles")],
    },
    allowed: () => opens("/admin/access/overview"),
    run: async () => {
      const { roles, members } = await request<Overview>("/admin/access/overview");
      const named = new Map(roles.map((r) => [r.code, r.name]));
      return members.map((m) => ({
        name: m.name,
        email: m.email,
        admin: yes(m.is_admin),
        roles: m.roles.map((code) => named.get(code) ?? code).join(", "),
      }));
    },
  },
  {
    meta: {
      key: "platform.apps",
      app: APP,
      titles: { mn: "Суулгасан апп", en: "Installed apps" },
      params: [],
      columns: [
        col("name", "Апп", "App"),
        col("version", "Хувилбар", "Version"),
        col("status", "Төлөв", "Status"),
        col("enabled", "Идэвхтэй", "Enabled"),
        col("update", "Шинэчлэлт бий", "Update available"),
        col("installed_at", "Суулгасан", "Installed", "date"),
      ],
    },
    allowed: () => opens("/installed-apps"),
    run: async () =>
      (await request<Installed>("/installed-apps")).map((a) => ({
        name: a.name,
        version: a.installed_version,
        status: a.status,
        enabled: yes(a.enabled),
        update: yes(a.update_available),
        installed_at: a.installed_at,
      })),
  },
  {
    meta: {
      key: "platform.activity_by_month",
      app: APP,
      titles: { mn: "Сарын үйл ажиллагаа", en: "Activity by month" },
      params: [],
      columns: [
        col("month", "Сар", "Month", "month", { chart: "category" }),
        col("actions", "Үйлдэл", "Actions", "number", { chart: "value", total: true }),
      ],
    },
    run: async () => {
      const { actions_by_month } = await request<Dashboard>("/tenant/profile/dashboard");
      // Oldest first, this month last: each count's month counted back from now.
      const now = new Date();
      return actions_by_month.map((actions, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (actions_by_month.length - 1 - i), 1);
        return { month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, actions };
      });
    },
  },
  {
    meta: {
      key: "platform.activity",
      app: APP,
      titles: { mn: "Сүүлийн үйлдлүүд", en: "Recent actions" },
      params: [],
      columns: [
        col("at", "Огноо", "Date", "date"),
        col("user", "Хэн", "Who"),
        col("action", "Үйлдэл", "Action"),
        col("target", "Юун дээр", "On"),
      ],
    },
    // The organisation's actions are an administrator's (can_read_activity); a member's list would be empty.
    allowed: () =>
      request<{ can_read_activity: boolean }>("/tenant/profile/dashboard").then(
        (d) => d.can_read_activity,
        () => false,
      ),
    run: async () =>
      (await request<Dashboard>("/tenant/profile/dashboard")).activity.map((a) => ({
        at: a.created_at,
        user: a.user,
        action: a.action,
        target: a.target_type,
      })),
  },
  {
    meta: {
      key: "platform.join_requests",
      app: APP,
      titles: { mn: "Элсэх хүсэлт", en: "Join requests" },
      params: [],
      columns: [
        col("name", "Нэр", "Name"),
        col("email", "Имэйл", "Email"),
        col("status", "Төлөв", "Status"),
        col("at", "Огноо", "Date", "date"),
      ],
    },
    allowed: () => opens("/admin/access/join-requests"),
    run: async () =>
      (await request<Joins>("/admin/access/join-requests")).requests.map((r) => ({
        name: r.name,
        email: r.email,
        status: r.status,
        at: r.created_at,
      })),
  },
];

const byKey = new Map(REPORTS.map((r) => [r.meta.key, r]));

/** The platform's group, first in the reports list: the reports this person may read, none if no one of them. */
export async function platformGroup(): Promise<ReportGroup[]> {
  const shown = await Promise.all(REPORTS.map((r) => (r.allowed ? r.allowed() : Promise.resolve(true))));
  const reports = REPORTS.filter((_, i) => shown[i]).map(({ meta }) => ({
    key: meta.key,
    app: APP,
    title: meta.titles.mn!,
    titles: meta.titles,
  }));
  return reports.length ? [{ app: APP, reports }] : [];
}

export const isPlatformReport = (key: string) => byKey.has(key);
export const platformMetadata = (key: string) => byKey.get(key)!.meta;

export async function runPlatformReport(key: string): Promise<{ key: string; title: string; result: ReportResult }> {
  const { meta, run } = byKey.get(key)!;
  const rows = await run();
  const totals: Record<string, number> = {};
  for (const c of meta.columns) if (c.total) totals[c.key] = rows.reduce((sum, r) => sum + Number(r[c.key] ?? 0), 0);
  return { key, title: meta.titles.mn!, result: { columns: meta.columns, rows, totals } };
}

/** A CSV a spreadsheet opens as it is: a BOM for the Cyrillic, every cell quoted, a formula's lead neutralised. */
export async function exportPlatformReport(key: string, locale: string): Promise<{ blob: Blob; filename: string }> {
  const { result } = await runPlatformReport(key);
  const cell = (v: unknown) => {
    const text = v === null || v === undefined ? "" : String(v);
    return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
  };
  const lang = locale === "en" ? "en" : "mn";
  const lines = [
    result.columns.map((c) => cell(c.titles[lang] ?? c.key)).join(","),
    ...result.rows.map((r) => result.columns.map((c) => cell(r[c.key])).join(",")),
  ];
  return { blob: new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), filename: `${key}.csv` };
}
