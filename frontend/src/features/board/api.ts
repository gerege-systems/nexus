/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The board's own calls.

import { request } from "@/shared/api/request";

export const boardApi = {
  // The organisation's limits (set by the operator) and where it stands against each: any member.
  // max null is no limit. Users now, storage (MB) at the last measurement, AI calls this month.
  organisationPlan: () =>
    request<{
      hard: boolean;
      limits: Array<{ metric: "users" | "storage_mb" | "ai_calls"; max: number | null; used: number }>;
      actions_this_month: number;
    }>("/tenant/plan"),
};
