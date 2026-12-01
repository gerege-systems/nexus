/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An organisation's member invitations (backend/internal/workspace/access/invitations.go): an administrator
// invites a person by registration number, and that person's first e-ID sign-in makes them a member.

import { request } from "@/shared/api/request";

export type MemberInvitation = {
  id: string;
  /** Masked by the server: the two letters and the last two digits. */
  reg_number: string;
  name: string;
  role_id: string;
  role_name: string;
  created_at: string;
  expires_at: string;
};

export const invitationsApi = {
  list: () => request<{ invitations: MemberInvitation[] }>("/admin/access/invitations"),
  create: (data: { reg_number: string; name: string; role_id?: string }) =>
    request<{ id: string; expires_at: string }>("/admin/access/invitations", { method: "POST", body: JSON.stringify(data) }),
  revoke: (id: string) => request<{ status: string }>(`/admin/access/invitations/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

// The organisation's limits (set by the operator) and where it stands against each: any member.
// max null is no limit. Users now, storage (MB) at the last measurement, AI calls this month.
export const planApi = {
  get: () =>
    request<{
      hard: boolean;
      limits: Array<{ metric: "users" | "storage_mb" | "ai_calls"; max: number | null; used: number }>;
      actions_this_month: number;
    }>("/tenant/plan"),
};
