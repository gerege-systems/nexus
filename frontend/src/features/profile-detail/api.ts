/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Профайлын дэлгэрэнгүй» (/api/v1/profile-details, backend/internal/workspace/profiledetail).

import { request } from "@/shared/api/request";

export interface Field {
  code: string;
  party: "person" | "organisation";
  category: string;
  kind: "text" | "date" | "email" | "phone" | "number" | "select" | "textarea" | "url";
  /** Where the value lives: e-ID (verified), the account, the organisation profile, or filled in here. */
  source: "self" | "eid" | "account" | "org_profile";
  sensitive: boolean;
  label_mn: string;
  label_en: string;
  options: string[];
}

export interface Bundle {
  code: string;
  label_mn: string;
  label_en: string;
  description_mn: string;
  description_en: string;
  fields: string[];
}

export interface Value {
  code: string;
  value: string;
  verified: boolean;
  source: Field["source"];
}

export interface Share {
  id: string;
  /** Asked of this workspace (it owns the details), or asked by it. */
  incoming: boolean;
  party_id: string;
  party_name: string;
  party_kind: "organisation" | "personal";
  bundle: string;
  fields: string[];
  purpose: string;
  status: "pending" | "approved" | "declined" | "revoked" | "expired";
  expires_at: string;
  created_at: string;
  reads: number;
}

const values = async (path: string) => (await request<{ values: Value[] | null }>(path)).values ?? [];

export const detailsApi = {
  catalog: () => request<{ fields: Field[]; bundles: Bundle[] }>("/profile-details/catalog"),
  mine: () => values("/profile-details/mine"),
  set: (code: string, value: string) => request<void>("/profile-details/mine", { method: "PUT", body: JSON.stringify({ code, value }) }),
  shares: async () => (await request<{ shares: Share[] | null }>("/profile-details/shares")).shares ?? [],
  approve: (id: string) => request<void>(`/profile-details/shares/${id}/approve`, { method: "POST" }),
  decline: (id: string) => request<void>(`/profile-details/shares/${id}/decline`, { method: "POST" }),
  end: (id: string) => request<void>(`/profile-details/shares/${id}`, { method: "DELETE" }),
  shared: (id: string) => values(`/profile-details/shares/${id}/values`),
  log: async (id: string) =>
    (await request<{ reads: { reader: string; fields: number; at: string }[] | null }>(`/profile-details/shares/${id}/log`)).reads ?? [],
};

/** A field's label in the reader's language. */
export const labelOf = (f: Pick<Field, "label_mn" | "label_en">, locale: string) => (locale === "en" ? f.label_en : f.label_mn);
