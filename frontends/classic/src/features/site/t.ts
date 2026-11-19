import { useI18n } from "@/shared/i18n";

import en from "./en.json";

const EN: Record<string, string> = en;

/**
 * The public site's words. Its pages are written in Mongolian (the design's
 * own text); every other language reads them in English (en.json, keyed by the
 * Mongolian). A string with no entry stays as written.
 */
export function useT() {
  const { locale } = useI18n();
  return (mn: string) => (locale === "mn" ? mn : (EN[mn] ?? mn));
}
