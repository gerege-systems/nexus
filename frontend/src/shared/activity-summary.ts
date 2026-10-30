/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * What an audit entry carried, in words, for the trail's middle column. The
 * details are ids and codes: a switch names its two organisations (nameOf is
 * the caller's list of them), an app change its slug and version, a sign-in
 * its method. Empty when there is nothing worth a column.
 */
export function activitySummary(details: Record<string, unknown> | null | undefined, nameOf: (id: string) => string): string {
  const text = (key: string) => (typeof details?.[key] === "string" ? (details[key] as string) : "");
  if (text("from") || text("to")) return `${nameOf(text("from"))} → ${nameOf(text("to"))}`;
  return [text("app_slug") || text("slug"), text("version") && `v${text("version")}`, text("email"), text("method")]
    .filter(Boolean)
    .join(" · ");
}
