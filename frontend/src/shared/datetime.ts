/**
 * One shape for every date, amount and number the platform shows.
 *
 * What was here before was `toLocaleString(locale)` at about sixty call sites,
 * on the reasoning that the browser knows where the reader is sitting. Two
 * things were wrong with that. The format: CLDR's `mn` renders
 * "2026 оны 9-р сарын 1, 14:20", which does not sort, does not line up in a
 * column, and reads differently in each language this product
 * ships — in an audit log, where the whole point is comparing two rows, that is
 * a defect. And the zone: an operator in Ulaanbaatar and one on a laptop still
 * set to UTC were reading the same ledger entry as two different times, with
 * nothing on screen to say so.
 *
 * So both are fixed here. `yyyy-MM-dd HH:mm`, 24-hour, Asia/Ulaanbaatar — the
 * format Mongolian government and banking systems use, identical in every
 * language, and sortable as text. `Intl` is still what converts the instant
 * into that zone; it is only its opinion about layout that is not wanted, so
 * the parts are assembled here instead of being asked for whole.
 */

/** Mongolia is UTC+8 the year round — no daylight saving to track. */
export const TIME_ZONE = "Asia/Ulaanbaatar";

const PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function parts(value: string | number | Date | null | undefined) {
  if (value === null || value === undefined || value === "") return null;
  const at = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(at.getTime())) return null;
  const found: Record<string, string> = {};
  for (const part of PARTS.formatToParts(at)) found[part.type] = part.value;
  // `hour12: false` still yields "24" for midnight in some engines.
  if (found.hour === "24") found.hour = "00";
  return found;
}

/**
 * How dates, times and numbers are written: the reader's choice on the
 * appearance screen (src/shell/theme.tsx Look). Read from storage at load so the
 * first render already uses it; the theme provider sets it again on a save.
 */
export interface Formats {
  date: "dot" | "dmy" | "word";
  time: "24" | "12";
  num: "space" | "comma";
}
const DEFAULT_FORMATS: Formats = { date: "dot", time: "24", num: "space" };
let formats: Formats = readFormats();
function readFormats(): Formats {
  try {
    const look = JSON.parse(globalThis.localStorage?.getItem("gerege_theme") || "null")?.look;
    return { ...DEFAULT_FORMATS, ...(look ? { date: look.date, time: look.time, num: look.num } : {}) };
  } catch {
    return DEFAULT_FORMATS;
  }
}
export function setFormats(next: Partial<Formats>) {
  formats = { ...DEFAULT_FORMATS, ...Object.fromEntries(Object.entries(next).filter(([key, v]) => key in DEFAULT_FORMATS && v)) };
}

function dayOf(p: Record<string, string>) {
  if (formats.date === "dmy") return `${p.day}.${p.month}.${p.year}`;
  if (formats.date === "word") {
    // «10 сарын 24»; the year only when it is not this one.
    const words = `${Number(p.month)} сарын ${Number(p.day)}`;
    return p.year === parts(new Date())?.year ? words : `${p.year} оны ${words}`;
  }
  return `${p.year}.${p.month}.${p.day}`;
}
function clockOf(p: Record<string, string>) {
  if (formats.time === "24") return `${p.hour}:${p.minute}`;
  const hour = Number(p.hour);
  return `${hour % 12 || 12}:${p.minute} ${hour < 12 ? "ҮӨ" : "ҮХ"}`;
}

/** `2026.09.01 14:20` (as the reader chose it), or "" when there is no usable value. */
export function formatMoment(value: string | number | Date | null | undefined): string {
  const p = parts(value);
  return p ? `${dayOf(p)} ${clockOf(p)}` : "";
}

/** `2026.09.01` — for columns where the time of day carries no information. */
export function formatDay(value: string | number | Date | null | undefined): string {
  const p = parts(value);
  return p ? dayOf(p) : "";
}

/** `14:20`, as the reader chose it. */
export function formatTime(value: string | number | Date | null | undefined): string {
  const p = parts(value);
  return p ? clockOf(p) : "";
}

const MN_WEEKDAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];
/** The weekday in Ulaanbaatar, in the reader's language. Browsers ship no Mongolian names; Intl falls back to English. */
export function weekdayOf(value: string | number | Date, locale: string): string {
  const at = value instanceof Date ? value : new Date(value);
  if (locale === "mn") return MN_WEEKDAYS[new Date(at.toLocaleString("en-US", { timeZone: TIME_ZONE })).getDay()];
  return new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, weekday: "long" }).format(at);
}

/** «11 сарын 19, Пүрэв» / "Thursday 19 November": today in Ulaanbaatar, for a dashboard's heading. Not Intl for Mongolian, as above. */
export function todayLine(locale: string): string {
  const now = new Date();
  if (!locale.startsWith("mn")) {
    return new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", timeZone: TIME_ZONE }).format(now);
  }
  const at = new Date(now.toLocaleString("en-US", { timeZone: TIME_ZONE }));
  return `${at.getMonth() + 1} сарын ${at.getDate()}, ${MN_WEEKDAYS[at.getDay()]}`;
}

/** «11-р сар» / "Nov": a month as a chart's column label. */
export function monthShort(value: Date, locale: string): string {
  if (!locale.startsWith("mn")) return new Intl.DateTimeFormat(locale, { month: "short", timeZone: TIME_ZONE }).format(value);
  return `${new Date(value.toLocaleString("en-US", { timeZone: TIME_ZONE })).getMonth() + 1}-р сар`;
}

/** `2026-09-01` in Ulaanbaatar whatever the display format: for grouping and comparing days. */
export function dayKey(value: string | number | Date | null | undefined): string {
  const p = parts(value);
  return p ? `${p.year}-${p.month}-${p.day}` : "";
}

/**
 * `1 250 000` (no-break spaces) or `1,250,000` — the reader's choice, dot
 * decimal either way.
 *
 * Not the interface language's grouping: a reader who has switched the app to
 * English should not start seeing a different number in the same table as a
 * colleague reading it in Mongolian. The choice is theirs, on the appearance
 * screen.
 */
export function formatNumber(value: number, fractionDigits = 0): string {
  if (!Number.isFinite(value)) return "";
  const text = value.toLocaleString("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return formats.num === "space" ? text.replace(/,/g, "\u00a0") : text;
}

/**
 * `25,000₮` — symbol after the amount, no space.
 *
 * `Intl.NumberFormat('mn-MN', {style:'currency'})` puts the symbol in front,
 * because that is what CLDR records; Mongolian banking and government screens
 * put it behind, and this platform is one of those. A currency that is not the
 * tögrög keeps its ISO code and a space, which is the honest way to show one.
 */
export function formatMoney(amount: number, currency = "MNT"): string {
  if (!Number.isFinite(amount)) return "";
  const digits = Number.isInteger(amount) ? 0 : 2;
  const body = formatNumber(amount, digits);
  return currency === "MNT" ? `${body}₮` : `${body} ${currency}`;
}

/** "3 days ago" for a timestamp, or `fallback` when there is none. */
export function relativeDate(value: string | undefined, fallback: string, locale: string) {
  if (!value) return fallback;
  const then = new Date(value).getTime();
  const days = Math.round((then - Date.now()) / 86_400_000);
  if (Number.isNaN(days)) return fallback;
  const hours = Math.round((then - Date.now()) / 3_600_000);
  // Chrome ships no Mongolian for RelativeTimeFormat and answers in English, so Mongolian is said here.
  if (locale === "mn") {
    if (Math.abs(days) < 1) return hours === 0 ? "Сая" : hours < 0 ? `${-hours} цагийн өмнө` : `${hours} цагийн дараа`;
    if (days === -1) return "Өчигдөр";
    return days < 0 ? `${-days} хоногийн өмнө` : `${days} хоногийн дараа`;
  }
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  return Math.abs(days) < 1 ? rtf.format(hours, "hour") : rtf.format(days, "day");
}
