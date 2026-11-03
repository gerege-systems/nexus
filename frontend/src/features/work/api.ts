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

export interface WorkTask {
  id: string;
  title: string;
  status: WorkTaskStatus;
  pinned: boolean;
  created_at: string;
  updated_at: string;
  turns?: WorkTurn[];
}

/** Said when a task is started, kept or forgotten, so the sidebar's list reads again. */
export const WORK_TASKS_CHANGED = "gerege:work-tasks-changed";

export const workApi = {
  workTasks: () => request<{ items: WorkTask[] }>("/me/tasks"),
  workTask: (id: string) => request<WorkTask>(`/me/tasks/${encodeURIComponent(id)}`),
  startWorkTask: (prompt: string) => request<WorkTask>("/me/tasks", { method: "POST", body: JSON.stringify({ prompt }) }),
  keepWorkTurn: (id: string, turn: Omit<WorkTurn, "id" | "created_at">) =>
    request<WorkTurn>(`/me/tasks/${encodeURIComponent(id)}/turns`, { method: "POST", body: JSON.stringify(turn) }),
  updateWorkTask: (id: string, patch: { title?: string; pinned?: boolean }) =>
    request<WorkTask>(`/me/tasks/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(patch) }),
  forgetWorkTask: (id: string) => request<void>(`/me/tasks/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
