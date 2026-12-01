/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Reports — the unified runner every app's reports appear in. The engine and
// the report definitions live in client-gerege-nexus (modules/reports); these
// are the platform-side calls its screens make.

import { request } from "../../shared/api/client";
import { refusal } from "@/shared/api/request";
import { errorStatus } from "@/shared/api/error";
import { exportPlatformReport, isPlatformReport, platformGroup, platformMetadata, runPlatformReport } from "./platform";

// 404: no reports module in this deployment (it is a distribution's app) — the platform's own reports alone.
const orNone =
  <T>(fallback: T) =>
  (err: unknown) => {
    if (errorStatus(err) === 404) return fallback;
    throw err;
  };

/** One report, as the list shows it. */
export interface ReportSummary {
  key: string;
  app: string;
  title: string;
  titles: Record<string, string>;
}

export interface ReportGroup {
  app: string;
  reports: ReportSummary[];
}

export interface ReportParamOption {
  value: string;
  titles: Record<string, string>;
}

export interface ReportParam {
  key: string;
  kind: "date_range" | "uuid" | "select" | "text" | "bool";
  titles: Record<string, string>;
  required: boolean;
  options?: ReportParamOption[];
  default?: unknown;
}

export interface ReportColumn {
  key: string;
  titles: Record<string, string>;
  kind: "text" | "number" | "money" | "date" | "month" | "percent";
  /** Which axis this column belongs on, when the report is drawn. */
  chart?: "category" | "value";
  total?: boolean;
}

export interface ReportMetadata {
  key: string;
  app: string;
  titles: Record<string, string>;
  params: ReportParam[];
  columns: ReportColumn[];
}

export interface ReportResult {
  columns: ReportColumn[];
  rows: Array<Record<string, unknown>>;
  totals?: Record<string, number>;
  notes?: Array<{ level: string; message: string }>;
}

export interface ReportSchedule {
  id: string;
  report_key: string;
  name: string;
  params: Record<string, unknown>;
  cron: string;
  format: string;
  recipients: string[];
  active: boolean;
  last_run_at?: string;
  last_status?: string;
  last_error?: string;
  created_at: string;
  titles?: Record<string, string>;
}

export interface ReportScheduleInput {
  report_key: string;
  name: string;
  params: Record<string, string>;
  cron: string;
  format: string;
  recipients: string[];
  active?: boolean;
}

export interface ReportGrant {
  id: string;
  report_key: string;
  grantor_tenant_id: string;
  grantor_name: string;
  grantee_tenant_id: string;
  grantee_name: string;
  scope: "counterparty" | "full";
  counterparty_ref?: string;
  valid_from: string;
  valid_until?: string;
  revoked_at?: string;
  accepted_at?: string;
  note?: string;
  created_at: string;
  /** Which side of the agreement this organisation is on. */
  direction: "given" | "received";
  titles?: Record<string, string>;
}

export interface ReportGrantRequest {
  grantor_registration_number: string;
  report_key: string;
  scope: "counterparty" | "full";
  valid_until?: string;
  note?: string;
}

export interface ReportAccessEntry {
  at: string;
  report_key: string;
  by: string;
  details: Record<string, unknown>;
}

export const reportsApi = {
  // The platform's reports first (./platform), then the reports module's where there is one.
  getReports: async () => {
    const [ours, theirs] = await Promise.all([
      platformGroup(),
      request<{ groups: ReportGroup[] }>("/reports").catch(orNone({ groups: [] as ReportGroup[] })),
    ]);
    return { groups: [...ours, ...(theirs.groups || [])] };
  },

  getReport: (key: string) =>
    isPlatformReport(key) ? Promise.resolve(platformMetadata(key)) : request<ReportMetadata>(`/reports/${encodeURIComponent(key)}`),

  runReport: (key: string, params: Record<string, string>) =>
    isPlatformReport(key)
      ? runPlatformReport(key)
      : request<{ key: string; title: string; result: ReportResult }>(`/reports/${encodeURIComponent(key)}/run`, {
          method: "POST",
          body: JSON.stringify({ params }),
        }),

  // The answer is a spreadsheet, not JSON, so the Response comes back bare:
  // the caller names the download from the Content-Disposition the server set
  // rather than guessing an extension.
  exportReport: async (key: string, params: Record<string, string>, format: "xlsx" | "csv") => {
    if (isPlatformReport(key)) return exportPlatformReport(key, document.documentElement.lang);
    const res = await request<Response>(`/reports/${encodeURIComponent(key)}/export?format=${format}`, {
      method: "POST",
      body: JSON.stringify({ params }),
      as: "response",
    });
    if (!res.ok) {
      throw await refusal(res);
    }
    const disposition = res.headers.get("Content-Disposition") || "";
    const match = /filename="?([^"]+)"?/.exec(disposition);
    return { blob: await res.blob(), filename: match?.[1] || `report.${format}` };
  },

  getReportSchedules: () =>
    request<{ schedules: ReportSchedule[]; delivery_configured: boolean }>("/reports/schedules").catch(
      orNone({ schedules: [] as ReportSchedule[], delivery_configured: false }),
    ),

  createReportSchedule: (input: ReportScheduleInput) =>
    request<{ id: string }>("/reports/schedules", { method: "POST", body: JSON.stringify(input) }),

  updateReportSchedule: (id: string, input: ReportScheduleInput) =>
    request<{ id: string }>(`/reports/schedules/${id}`, { method: "PUT", body: JSON.stringify(input) }),

  deleteReportSchedule: (id: string) => request<void>(`/reports/schedules/${id}`, { method: "DELETE" }),

  // Cross-tenant sharing (§3.5 of the monitoring and reporting proposal).
  getReportGrants: () => request<{ grants: ReportGrant[] }>("/reports/grants"),

  getReportAccessHistory: () => request<{ history: ReportAccessEntry[] }>("/reports/grants/history"),

  requestReportGrant: (input: ReportGrantRequest) =>
    request<{ id: string }>("/reports/grants", { method: "POST", body: JSON.stringify(input) }),

  acceptReportGrant: (id: string) => request<{ id: string }>(`/reports/grants/${id}/accept`, { method: "POST" }),

  revokeReportGrant: (id: string) => request<{ id: string }>(`/reports/grants/${id}/revoke`, { method: "POST" }),

  runConsolidatedReport: (key: string, params: Record<string, string>) =>
    request<{ key: string; title: string; result: ReportResult }>(`/reports/${encodeURIComponent(key)}/run-consolidated`, {
      method: "POST",
      body: JSON.stringify({ params }),
    }),
};
