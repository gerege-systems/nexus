/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// What a time zone or currency field offers: the browser's own lists (Intl),
// the most used first and whatever is set now kept, rather than a list kept here.

const FIRST = { timezone: ["Asia/Ulaanbaatar", "Asia/Hovd", "Asia/Choibalsan"], currency: ["MNT", "USD", "EUR", "CNY", "RUB"] };

export function intlChoices(key: "timezone" | "currency", current: string): { value: string; label: string }[] {
  const all = Intl.supportedValuesOf(key === "timezone" ? "timeZone" : "currency");
  const names = key === "currency" ? new Intl.DisplayNames(["mn", "en"], { type: "currency" }) : null;
  const values = [...new Set([...FIRST[key], ...(current ? [current] : []), ...all])];
  return values.map((value) => ({ value, label: names ? `${value} · ${names.of(value) ?? value}` : value }));
}
