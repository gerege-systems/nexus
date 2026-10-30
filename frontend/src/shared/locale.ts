/**
 * Where the reader's language is written down, and what it is when nobody has
 * chosen yet.
 *
 * A file of its own, and deliberately *not* `src/shared/i18n`, because the server
 * needs both: `src/app/layout.tsx` reads the cookie to title the tab in the right
 * language. `src/shared/i18n/index.tsx` carries `"use client"`, and a server component
 * importing a value from a client module does not get the value — it gets a
 * client reference, a function standing in for something that will exist in the
 * browser. Nothing warns about it: the cookie was looked up under a function,
 * found nothing, and every tab was titled in Mongolian while its page read in
 * English.
 */
export type Locale = "mn" | "ar" | "zh" | "en" | "fr" | "ru" | "es";

/** The language nobody has chosen yet. */
export const DEFAULT_LOCALE: Locale = "mn";

/**
 * One name for two stores. The switcher writes localStorage (the browser's own
 * memory of the choice) and a cookie (the only half the server can read), and
 * they are the same setting — a reader whose tab disagrees with their page has
 * been told two things about which language they are in.
 */
export const LOCALE_KEY = "locale";

/**
 * The languages written right to left. Arabic reverses the whole layout, so
 * the document's `dir` follows the language — and it has to be in the HTML
 * the server sends, not set by a client effect a paint later, or a reader of
 * Arabic sees the page jump from one direction to the other on every load.
 */
export const RTL_LOCALES: ReadonlySet<Locale> = new Set<Locale>(["ar"]);

export function directionOf(locale: string): "rtl" | "ltr" {
  return RTL_LOCALES.has(locale as Locale) ? "rtl" : "ltr";
}
