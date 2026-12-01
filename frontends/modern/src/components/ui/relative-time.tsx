"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { formatString, uiStrings } from "@/components/ui/strings";

// Not in shadcn; kept with the former gerege-ui library's API: `date`, `now`, `absolute` (the title's format).
// «3 мин өмнө» under 30 days, the absolute date after; every instance re-renders on one shared
// 30-second clock.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => listeners.forEach((l) => l()), 30_000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

const minuteNow = () => Math.floor(Date.now() / MINUTE) * MINUTE;

type FormatDateOptions = { tz?: string; pattern?: string };

const pad = (n: number | undefined, width = 2) => String(n ?? 0).padStart(width, "0");
const formatters = new Map<string, Intl.DateTimeFormat>();

/** `formatDate(d, { tz: "Asia/Ulaanbaatar", pattern: "yyyy-MM-dd HH:mm" })` — the library's formatter. */
function formatDate(
  value: Date | number | string,
  { tz = "Asia/Ulaanbaatar", pattern = "yyyy-MM-dd HH:mm" }: FormatDateOptions = {},
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  let formatter = formatters.get(tz);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(tz, formatter);
  }
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) if (part.type !== "literal") parts[part.type] = Number(part.value);
  const hour = parts.hour === 24 ? 0 : parts.hour;
  return pattern.replace(/yyyy|MM|dd|HH|mm|ss|M|d|H/g, (token) => {
    switch (token) {
      case "yyyy":
        return String(parts.year);
      case "MM":
        return pad(parts.month);
      case "dd":
        return pad(parts.day);
      case "HH":
        return pad(hour);
      case "mm":
        return pad(parts.minute);
      case "ss":
        return pad(parts.second);
      case "M":
        return String(parts.month);
      case "d":
        return String(parts.day);
      case "H":
        return String(hour);
      default:
        return token;
    }
  });
}

type RelativeTimeProps = Omit<React.ComponentProps<"time">, "dateTime"> & {
  date: Date | number | string;
  now?: Date | number;
  absolute?: FormatDateOptions;
};

function RelativeTime({ date, now, absolute, className, ...props }: RelativeTimeProps) {
  const words = uiStrings.relativeTime;
  const when = date instanceof Date ? date : new Date(date);
  const clock = React.useSyncExternalStore(subscribe, minuteNow, minuteNow);
  const reference = now === undefined ? clock : now instanceof Date ? now.getTime() : now;
  const delta = when.getTime() - reference;
  const distance = Math.abs(delta);
  const future = delta > 0;
  const full = formatDate(when, absolute);
  let text: string;
  if (distance < MINUTE) text = words.justNow;
  else if (distance < HOUR) text = formatString(future ? words.inMinutes : words.minutesAgo, { n: Math.round(distance / MINUTE) });
  else if (distance < DAY) text = formatString(future ? words.inHours : words.hoursAgo, { n: Math.round(distance / HOUR) });
  else if (distance < 30 * DAY) text = formatString(future ? words.inDays : words.daysAgo, { n: Math.round(distance / DAY) });
  else text = full;
  return (
    <time
      data-slot="relative-time"
      dateTime={Number.isNaN(when.getTime()) ? undefined : when.toISOString()}
      title={full}
      className={cn("tabular", className)}
      {...props}
    >
      {text}
    </time>
  );
}

export { RelativeTime, formatDate, type FormatDateOptions, type RelativeTimeProps };
