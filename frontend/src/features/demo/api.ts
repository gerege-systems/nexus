"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { request } from "@/shared/api/request";

/** «Демо хүсэлт» (backend workspace/demo): the platform's local app for trying the request model. Person routes under /demo/me, the organisation's under /demo/org. */
export const demoApi = {
  organisations: () => request<{ organisations: Array<{ id: string; name: string }> }>("/demo/me/organisations"),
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
    }>("/demo/me/requests"),
  /** The organisation's side: its requests and the asks it sent (the app installed in the organisation). */
  orgRequests: () => request<Awaited<ReturnType<typeof demoApi.requests>>>("/demo/org/requests"),
  ask: (body: { kind: string; org_id: string; body: string }) =>
    request<{ id: string }>("/demo/me/requests", { method: "POST", body: JSON.stringify(body) }),
  decide: (id: string, status: string, answer: string) =>
    request<{ status: string }>(`/demo/org/requests/${encodeURIComponent(id)}/decide`, {
      method: "POST",
      body: JSON.stringify({ status, answer }),
    }),
  /** Whom the organisation may ask: its members and the citizens who asked it something. */
  people: () => request<{ people: Array<{ id: string; name: string; email: string }> }>("/demo/org/people"),
  askPerson: (userID: string, body: string) =>
    request<{ id: string }>("/demo/org/asks", { method: "POST", body: JSON.stringify({ user_id: userID, body }) }),
  answer: (id: string, accept: boolean, answer: string) =>
    request<{ status: string }>(`/demo/me/asks/${encodeURIComponent(id)}/answer`, {
      method: "POST",
      body: JSON.stringify({ accept, answer }),
    }),
};
