import type { coreApi } from "@/shared/api/client";
import type { TranslationKey } from "@/shared/i18n";
import type { Tone } from "@/shared/tones";

export type Organisation = Awaited<ReturnType<typeof coreApi.getOrganisation>>;

/**
 * What a complete organisation profile has: the nine things documents and
 * reports print. The dashboard's figure and setup step and the Профайл tab's
 * checklist all read this one list, so they cannot disagree about what is
 * missing. The address counts once, whichever of its lines is filled.
 */
export const PROFILE_CHECKLIST: { id: string; label: TranslationKey; filled: (org: Organisation) => boolean }[] = [
  { id: "name", label: "core.field.name", filled: (o) => Boolean(o.name?.trim()) },
  { id: "legal_name", label: "core.field.legal_name", filled: (o) => Boolean(o.legal_name?.trim()) },
  { id: "registration_number", label: "core.field.registration_number", filled: (o) => Boolean(o.registration_number?.trim()) },
  { id: "tax_number", label: "core.field.tax_number", filled: (o) => Boolean(o.tax_number?.trim()) },
  { id: "address", label: "core.group.address", filled: (o) => [o.province, o.district, o.khoroo, o.address_line].some((v) => v?.trim()) },
  { id: "phone", label: "base.field.phone", filled: (o) => Boolean(o.phone?.trim()) },
  { id: "email", label: "base.field.email", filled: (o) => Boolean(o.email?.trim()) },
  { id: "website", label: "core.field.website", filled: (o) => Boolean(o.website?.trim()) },
  { id: "logo_url", label: "core.field.logo_url", filled: (o) => Boolean(o.logo_url?.trim()) },
];

export function profileCompleteness(org: Organisation) {
  const items = PROFILE_CHECKLIST.map((item) => ({ ...item, done: item.filled(org) }));
  const filled = items.filter((item) => item.done).length;
  return { items, filled, total: items.length, percent: Math.round((filled / items.length) * 100) };
}

/** Which kind of thing an audit action is about, for the activity tab's chips and colours. */
export type ActivityKind = "app" | "members" | "access" | "profile" | "auth" | "other";

export function activityKind(action: string): ActivityKind {
  if (/(^|\.)app\./.test(action)) return "app";
  if (/member|join|invite/.test(action)) return "members";
  if (/^access\.|role|permission/.test(action)) return "access";
  if (/^tenant\.profile|^core\.sync|^tenant\.(export|maintenance)/.test(action)) return "profile";
  if (/^auth\.|session|login|identity\.|passkey|second_factor/.test(action)) return "auth";
  return "other";
}

export const KIND_TONE: Record<ActivityKind, Tone> = {
  app: "violet",
  members: "blue",
  access: "teal",
  profile: "amber",
  auth: "sky",
  other: "blue",
};

/** An action that took something away or was refused reads red, whatever it was about. */
export const isNegative = (action: string) => /reject|delete|disable|uninstall|denied|fail|revoke|withdraw|refused/.test(action);

/** How an organisation's door reads (join_policy: "on_request", "open" or "closed"), short or in full. */
export const joinPolicyFact = (policy?: string, long = false) =>
  policy === "open"
    ? long
      ? "core.dashboard.fact.join_open_long"
      : "core.dashboard.fact.join_open"
    : policy === "closed"
      ? "core.dashboard.fact.join_closed"
      : long
        ? "core.dashboard.fact.join_on_request_long"
        : "core.dashboard.fact.join_on_request";
