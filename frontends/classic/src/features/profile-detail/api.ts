/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мэдээлэл ба хуваалцалт» (/api/v1/profile-details, backend/internal/workspace/profiledetail).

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
  /** Holds up to three entries, the first the active one everything reads. */
  repeatable: boolean;
  /** Seen by being partners (an ID card's, an organisation's public address): never asked for. */
  open?: boolean;
}

/** One entry of a detail filled in here: 1 is the active one. */
export interface Entry {
  code: string;
  entry: number;
  value: string;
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
  /** What the asker may read now: shared one by one in the chat's card, all of them once approved. */
  shared: string[];
  purpose: string;
  status: "pending" | "approved" | "declined" | "revoked" | "expired";
  expires_at: string;
  created_at: string;
  /** When it was answered: approved, the moment all of it was shared. */
  decided_at?: string;
  reads: number;
  /** Shared back to who asked (who asks gives theirs, migration 00215), not asked for. */
  reciprocal?: boolean;
}

const values = async (path: string) => (await request<{ values: Value[] | null }>(path)).values ?? [];

/** The organisation record's codes and the field of /tenant/profile each is (backend/internal/workspace/profile). */
export const ORG_RECORD: Record<string, string> = {
  "org.name": "name",
  "org.legal_name": "legal_name",
  "org.registration_number": "registration_number",
  "org.tax_number": "tax_number",
  "org.address.province": "province",
  "org.address.district": "district",
  "org.address.khoroo": "khoroo",
  "org.address.admin_code": "admin_unit_code",
  "org.address.line": "address_line",
  "org.address.postal_code": "postal_code",
  "org.phone": "phone",
  "org.email": "email",
  "org.website": "website",
  "org.logo_url": "logo_url",
};

export const detailsApi = {
  catalog: () => request<{ fields: Field[]; bundles: Bundle[] }>("/profile-details/catalog"),
  mine: () => values("/profile-details/mine"),
  // An organisation's record (source org_profile) is edited here too, its one place: written to the record itself.
  set: (code: string, value: string, entry = 1) =>
    code in ORG_RECORD
      ? request<void>("/tenant/profile", { method: "PUT", body: JSON.stringify({ [ORG_RECORD[code]!]: value }) })
      : request<void>("/profile-details/mine", { method: "PUT", body: JSON.stringify({ code, value, entry }) }),
  define: (label: string, kind: Field["kind"], options: string[]) =>
    request<{ code: string; created: boolean }>("/profile-details/fields", {
      method: "POST",
      body: JSON.stringify({ label, kind, options }),
    }),
  entries: async () => (await request<{ entries: Entry[] | null }>("/profile-details/entries")).entries ?? [],
  makeActive: (category: string, entry: number) =>
    request<void>("/profile-details/entries/active", { method: "POST", body: JSON.stringify({ category, entry }) }),
  removeEntry: (category: string, entry: number) =>
    request<void>("/profile-details/entries/remove", { method: "POST", body: JSON.stringify({ category, entry }) }),
  shares: async () => (await request<{ shares: Share[] | null }>("/profile-details/shares")).shares ?? [],
  approve: (id: string) => request<void>(`/profile-details/shares/${id}/approve`, { method: "POST" }),
  decline: (id: string) => request<void>(`/profile-details/shares/${id}/decline`, { method: "POST" }),
  share: (id: string, codes: string[]) =>
    request<void>(`/profile-details/shares/${id}/share`, { method: "POST", body: JSON.stringify({ codes }) }),
  remind: (id: string) => request<void>(`/profile-details/shares/${id}/remind`, { method: "POST" }),
  end: (id: string) => request<void>(`/profile-details/shares/${id}`, { method: "DELETE" }),
  shared: (id: string) => values(`/profile-details/shares/${id}/values`),
  log: async (id: string) =>
    (await request<{ reads: { reader: string; fields: number; at: string }[] | null }>(`/profile-details/shares/${id}/log`)).reads ?? [],
};

/** An organisation that names this one as its parent (GET /tenant/children, backend profile/parent_link.go). */
export interface ChildLink {
  id: string;
  name: string;
  /** False while the claim waits for this organisation's answer. */
  confirmed: boolean;
}

/** The parent's side of the link between organisations (migration 00208): its administrator's, for its direct children only. */
export const groupApi = {
  children: async () => (await request<{ children: ChildLink[] | null }>("/tenant/children")).children ?? [],
  confirm: (id: string) => request<void>(`/tenant/children/${encodeURIComponent(id)}/confirm`, { method: "POST" }),
  /** Declines a claim that is waiting, or removes a confirmed link: either way the child's claim is cleared. */
  remove: (id: string) => request<void>(`/tenant/children/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

/** A field's label in the reader's language. */
export const labelOf = (f: Pick<Field, "label_mn" | "label_en">, locale: string) => (locale === "en" ? f.label_en : f.label_mn);
