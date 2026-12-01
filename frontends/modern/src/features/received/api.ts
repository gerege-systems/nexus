/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// What the person's AI assistants sent them (backend person/received.go).

import { request } from "../../shared/api/client";

export type Received = {
  id: string;
  source: string;
  title: string;
  body?: string;
  created_at: string;
  read_at: string | null;
  kind?: "doc" | "table";
};

export const receivedApi = {
  list: () => request<{ items: Received[] }>("/me/received"),
  get: (id: string) => request<Received>(`/me/received/${encodeURIComponent(id)}`),
  // The address to paste into an assistant (MCP_HOST's, or the API's own).
  connectUrl: () => request<{ connect_url?: string }>("/mcp/metadata").then((m) => m.connect_url ?? ""),
  remove: (id: string) => request<void>(`/me/received/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
