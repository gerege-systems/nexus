/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Who an organisation's services are for (/api/v1/offerings, backend/internal/workspace/offerings).

import { request } from "@/shared/api/request";

/** Staff alone (the default), active partners, or everyone. */
export type Audience = "staff" | "partners" | "public";

/** Another organisation's service open to this workspace. */
export interface Offered {
  tenant_id: string;
  tenant_name: string;
  app_id: string;
  menu_id: string;
  audience: Exclude<Audience, "staff">;
  title: string;
  description: string;
}

/** One of this organisation's services opened beyond its staff. */
export interface AudienceSetting {
  app_id: string;
  menu_id: string;
  audience: Audience;
  title: string;
  description: string;
}

const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });

export const offeringsApi = {
  offered: async () => (await request<{ services: Offered[] | null }>("/offerings")).services ?? [],
  mine: async () => (await request<{ services: AudienceSetting[] | null }>("/offerings/mine")).services ?? [],
  set: (setting: AudienceSetting) => request<void>("/offerings/mine", json("PUT", setting)),
  ask: (service: Offered, note: string) =>
    request<{ id: string }>(
      "/offerings/requests",
      json("POST", { tenant_id: service.tenant_id, app_id: service.app_id, menu_id: service.menu_id, note }),
    ),
};
