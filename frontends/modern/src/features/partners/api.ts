/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Түнш»'s API (/api/v1/partners, backend/internal/workspace/partners).

import { request } from "@/shared/api/request";

export interface Partner {
  id: string;
  status: "pending" | "active";
  /** This workspace sent the request. */
  outgoing: boolean;
  party_id: string;
  name: string;
  /** "personal" is a person. */
  kind: "organisation" | "personal";
  note: string;
  /** This side's own label; the other side never sees it. */
  label: string;
  created_at: string;
  responded_at?: string;
  /** This side shows its contact details to the partner. */
  shares: boolean;
  /** The partner shows theirs: GET /partners/{id}/contact answers. */
  they_share: boolean;
}

/** An organisation's profile, or a person's verified phone and real email; empty fields are left out. */
export interface Contact {
  name: string;
  registration_number?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
}

/** An organisation by its slug, or a person by @username or verified phone. */
export type RequestBody = { slug: string; note?: string } | { handle: string; note?: string };

/** How an organisation takes partnership requests: each approved, organisations' at once, or all at once. */
export type PartnerPolicy = "manual" | "organisations" | "auto";

const post = { method: "POST" };

export const partnersApi = {
  /** Organisations to ask, by name or address: not this workspace, but the caller's other organisations too. */
  directory: async (q: string) =>
    (await request<{ organisations: Array<{ slug: string; name: string }> | null }>(`/partners/directory?q=${encodeURIComponent(q)}`))
      .organisations ?? [],
  policy: async () => (await request<{ policy: PartnerPolicy }>("/partners/policy")).policy,
  setPolicy: (policy: PartnerPolicy) => request<void>("/partners/policy", { method: "PUT", body: JSON.stringify({ policy }) }),
  list: async () => (await request<{ partners: Partner[] | null }>("/partners")).partners ?? [],
  request: (body: RequestBody) =>
    request<{ id: string; status: Partner["status"] }>("/partners", { method: "POST", body: JSON.stringify(body) }),
  accept: (id: string) => request<void>(`/partners/${id}/accept`, post),
  decline: (id: string) => request<void>(`/partners/${id}/decline`, post),
  end: (id: string) => request<void>(`/partners/${id}`, { method: "DELETE" }),
  contact: (id: string) => request<Contact>(`/partners/${id}/contact`),
  /** The partner's open details (an ID card's, an organisation's public address), seen by being partners. */
  open: async (id: string) =>
    (await request<{ values: { code: string; value: string; verified: boolean }[] | null }>(`/partners/${id}/open`)).values ?? [],
  share: (id: string, share: boolean) => request<void>(`/partners/${id}/share`, { method: "PUT", body: JSON.stringify({ share }) }),
  /** Opens (or finds) the conversation with this partner in «Харилцаа» (messages.go Open, kind "partner"). */
  message: (id: string) =>
    request<{ id: string }>("/messages/conversations", { method: "POST", body: JSON.stringify({ kind: "partner", partnership_id: id }) }),
  label: (id: string, label: string) => request<void>(`/partners/${id}/label`, { method: "PUT", body: JSON.stringify({ label }) }),
};
