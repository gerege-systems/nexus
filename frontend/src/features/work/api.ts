/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Work»'s tasks: what a person handed the assistant and the conversation of
// each (backend person/work.go, migration 00181).

import { request } from "../../shared/api/client";

export type WorkTaskStatus = "running" | "done" | "failed";

export interface WorkTurn {
  id?: string;
  role: "user" | "model";
  text: string;
  tools: string[];
  degraded: boolean;
  created_at?: string;
}

export interface WorkProject {
  id: string;
  name: string;
  /** The desktop app's working directory for it, when one was chosen there. */
  folder: string | null;
  created_at: string;
}
export interface WorkTask {
  id: string;
  /** The project it is filed in, if any. */
  project_id?: string | null;
  title: string;
  status: WorkTaskStatus;
  pinned: boolean;
  created_at: string;
  updated_at: string;
  origin?: "person" | "schedule";
  turns?: WorkTurn[];
}

/** Said when a task is started, kept or forgotten, so the sidebar's list reads again. */
export const WORK_TASKS_CHANGED = "gerege:work-tasks-changed";

export const workApi = {
  workTasks: () => request<{ items: WorkTask[] }>("/me/tasks"),
  workTask: (id: string) => request<WorkTask>(`/me/tasks/${encodeURIComponent(id)}`),
  startWorkTask: (prompt: string, projectId?: string) =>
    request<WorkTask>("/me/tasks", { method: "POST", body: JSON.stringify({ prompt, project_id: projectId || "" }) }),
  workProjects: () => request<{ items: WorkProject[] }>("/me/projects"),
  addWorkProject: (p: { name: string; folder?: string }) =>
    request<WorkProject>("/me/projects", { method: "POST", body: JSON.stringify(p) }),
  removeWorkProject: (id: string) => request<void>(`/me/projects/${encodeURIComponent(id)}`, { method: "DELETE" }),
  keepWorkTurn: (id: string, turn: Omit<WorkTurn, "id" | "created_at">) =>
    request<WorkTurn>(`/me/tasks/${encodeURIComponent(id)}/turns`, { method: "POST", body: JSON.stringify(turn) }),
  updateWorkTask: (id: string, patch: { title?: string; pinned?: boolean; project_id?: string }) =>
    request<WorkTask>(`/me/tasks/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(patch) }),
  forgetWorkTask: (id: string) => request<void>(`/me/tasks/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

export interface WorkSkill {
  /** "catalog:<key>" for Nexus's market and built-ins, an id for the person's own. */
  id: string;
  kind: "builtin" | "market" | "mine";
  category?: string;
  name: string;
  description: string;
  instructions: string;
  installed: boolean;
  enabled: boolean;
  /** How many people have it on. */
  installs: number;
}
export interface WorkConnector {
  /** "catalog:<key>" for Nexus's catalogue, an id for the person's own. */
  id: string;
  kind: "catalog" | "mine";
  category?: string;
  /** How it is signed in to: the service's OAuth, nothing, a token, or the desktop app. */
  auth: "oauth" | "none" | "token" | "desktop";
  name: string;
  description: string;
  url?: string;
  installed: boolean;
  connected: boolean;
  enabled: boolean;
}
export type WorkCadence = "once" | "daily" | "weekdays" | "weekly" | "monthly";
export interface WorkSchedule {
  id: string;
  prompt: string;
  cadence: WorkCadence;
  at_time: string;
  timezone: string;
  enabled: boolean;
  next_run_at: string | null;
  last_run_at: string | null;
  last_task: string | null;
}
export interface WorkPageItem {
  id: string;
  task_id: string | null;
  title: string;
  body?: string;
  visibility: "private" | "link";
  share_token: string;
  created_at: string;
  updated_at: string;
  /** In the list: "table" when it holds a markdown table, else "doc". */
  kind?: "doc" | "table";
}
export interface WorkChannel {
  id: string;
  kind: "telegram";
  status: "pairing" | "connected";
  pair_code: string | null;
  display_name: string;
  connected_at: string | null;
}
export interface WorkChannelSetup {
  telegram: { available: boolean; bot: string };
}
export interface WorkAPIKey {
  id: string;
  name: string;
  scope: "read" | "tasks";
  prefix: string;
  created_at: string;
  last_used_at: string | null;
  key?: string;
}

const json = (body: unknown, method = "POST") => ({ method, body: JSON.stringify(body) });
const at = (base: string, id: string) => `${base}/${encodeURIComponent(id)}`;

export const workToolsApi = {
  workSkills: (lang?: string) => request<{ items: WorkSkill[] }>(lang ? `/me/skills?lang=${encodeURIComponent(lang)}` : "/me/skills"),
  addWorkSkill: (skill: { name: string; description: string; instructions: string }) => request<WorkSkill>("/me/skills", json(skill)),
  installWorkSkill: (id: string) => request<void>(at("/me/skills", id), { method: "POST" }),
  updateWorkSkill: (id: string, patch: Partial<Pick<WorkSkill, "name" | "description" | "instructions" | "enabled">>) =>
    request<WorkSkill | void>(at("/me/skills", id), json(patch, "PATCH")),
  deleteWorkSkill: (id: string) => request<void>(at("/me/skills", id), { method: "DELETE" }),

  workConnectors: (lang?: string) =>
    request<{ items: WorkConnector[] }>(lang ? `/me/connectors?lang=${encodeURIComponent(lang)}` : "/me/connectors"),
  addWorkConnector: (c: { name: string; url: string; token?: string }) => request<{ id: string }>("/me/connectors", json(c)),
  connectWorkConnector: (id: string, redirect: string) =>
    request<{ status?: string; authorization_url?: string }>(`${at("/me/connectors", id)}/connect`, json({ redirect })),
  finishWorkConnector: (state: string, code: string) => request<{ name: string }>("/me/connectors/callback", json({ state, code })),
  updateWorkConnector: (id: string, enabled: boolean) => request<void>(at("/me/connectors", id), json({ enabled }, "PATCH")),
  removeWorkConnector: (id: string) => request<void>(at("/me/connectors", id), { method: "DELETE" }),

  workSchedules: () => request<{ items: WorkSchedule[] }>("/me/schedules"),
  addWorkSchedule: (s: { prompt: string; cadence: WorkCadence; at_time: string; timezone: string }) =>
    request<WorkSchedule>("/me/schedules", json(s)),
  switchWorkSchedule: (id: string, enabled: boolean) => request<WorkSchedule>(at("/me/schedules", id), json({ enabled }, "PATCH")),
  runWorkSchedule: (id: string) => request<WorkTask>(`${at("/me/schedules", id)}/run`, { method: "POST" }),
  deleteWorkSchedule: (id: string) => request<void>(at("/me/schedules", id), { method: "DELETE" }),

  workPages: () => request<{ items: WorkPageItem[] }>("/me/pages"),
  workPage: (id: string) => request<WorkPageItem>(at("/me/pages", id)),
  keepWorkPage: (p: { title: string; body: string; task_id?: string }) => request<WorkPageItem>("/me/pages", json(p)),
  updateWorkPage: (id: string, patch: Partial<Pick<WorkPageItem, "title" | "body" | "visibility">>) =>
    request<WorkPageItem>(at("/me/pages", id), json(patch, "PATCH")),
  deleteWorkPage: (id: string) => request<void>(at("/me/pages", id), { method: "DELETE" }),
  sharedWorkPage: (token: string) => request<{ title: string; body: string; updated_at: string }>(at("/pages", token)),

  workChannels: () => request<{ items: WorkChannel[]; setup: WorkChannelSetup }>("/me/channels"),
  connectWorkChannel: (kind: "telegram") => request<WorkChannel>(at("/me/channels", kind), { method: "POST" }),
  disconnectWorkChannel: (kind: "telegram") => request<void>(at("/me/channels", kind), { method: "DELETE" }),

  workAPIKeys: () => request<{ items: WorkAPIKey[] }>("/me/api-keys"),
  makeWorkAPIKey: (name: string, scope: "read" | "tasks") => request<WorkAPIKey>("/me/api-keys", json({ name, scope })),
  revokeWorkAPIKey: (id: string) => request<void>(at("/me/api-keys", id), { method: "DELETE" }),
};
