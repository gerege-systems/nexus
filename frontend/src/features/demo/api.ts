"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { request } from "@/shared/api/request";

/** «Демо хүсэлт» (backend workspace/demo): the request model's test service, where DEMO_REQUESTS is on. */
export const demoApi = {
  config: () => request<{ enabled: boolean }>("/demo/config"),
  organisations: () => request<{ organisations: Array<{ id: string; name: string }> }>("/demo/organisations"),
  requests: () =>
    request<{
      requests: Array<{
        id: string;
        direction: "to_org" | "to_person";
        kind: string;
        body: string;
        status: string;
        answer: string;
        person_name: string;
        org_name: string;
        mine: boolean;
        updated_at: string;
      }>;
    }>("/demo/requests"),
  ask: (body: { kind: string; org_id: string; body: string }) =>
    request<{ id: string }>("/demo/requests", { method: "POST", body: JSON.stringify(body) }),
  decide: (id: string, status: string, answer: string) =>
    request<{ status: string }>(`/demo/requests/${encodeURIComponent(id)}/decide`, {
      method: "POST",
      body: JSON.stringify({ status, answer }),
    }),
  askPerson: (email: string, body: string) =>
    request<{ id: string }>("/demo/asks", { method: "POST", body: JSON.stringify({ email, body }) }),
  answer: (id: string, accept: boolean, answer: string) =>
    request<{ status: string }>(`/demo/asks/${encodeURIComponent(id)}/answer`, {
      method: "POST",
      body: JSON.stringify({ accept, answer }),
    }),
};
