/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An organisation's invitation to somebody who already has an account is an offer, theirs to join or decline
// (backend/internal/workspace/identity/invitations.go). Only the invitations filed under their own e-ID are listed.

import { request } from "@/shared/api/request";

export type InvitationOffer = { id: string; organisation: string; role: string; expires_at: string };

export const invitationOffersApi = {
  list: () => request<{ invitations: InvitationOffer[] }>("/profile/invitations"),
  answer: (id: string, accept: boolean) =>
    request<{ status: string }>(`/profile/invitations/${encodeURIComponent(id)}`, { method: "POST", body: JSON.stringify({ accept }) }),
};
