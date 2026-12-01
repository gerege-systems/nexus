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

/**
 * Names the switcher's organisations for activitySummary: by name, and with the
 * slug beside it where two share a name (a person's home and their personal
 * organisation both carry the person's name). "…" for one no longer in the list.
 */
export function organisationNames(list: { id: string; name: string; slug: string }[] | null | undefined): (id: string) => string {
  return (id) => {
    const found = list?.find((item) => item.id === id);
    if (!found) return "…";
    const twin = list?.some((item) => item.id !== id && item.name === found.name);
    return twin ? `${found.name} (${found.slug})` : found.name;
  };
}
