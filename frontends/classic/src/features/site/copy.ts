"use client";

import { useBrandCopy } from "@/shared/brand-context";
import { useI18n, type TranslationKey } from "@/shared/i18n";

/**
 * The front page's words: each line is a `website.*` key the deployment may
 * rewrite in brand/copy.json, with this design's text as its default.
 *
 * - `text(key, ...aliases)`: the key's text, unless the copy set one of the
 *   older keys a line used to be (power-grid's `website.view.hero_title_lead`
 *   is the hero's first line), which then wins.
 * - `set(key)`: whether the copy rewrote the key — a default second line goes
 *   only under a default first one, never under the deployment's own.
 * - A line rewritten to an empty string is a line the deployment does not
 *   want: `text` returns "" and callers draw nothing.
 */
export function useCopy() {
  const { t, locale } = useI18n();
  const copy = useBrandCopy();
  const set = (key: string) => copy[key]?.[locale] !== undefined;
  const text = (key: TranslationKey, ...aliases: string[]): string => {
    for (const alias of aliases) if (set(alias)) return t(alias as TranslationKey);
    if (set(key)) return copy[key]?.[locale]?.trim() ? t(key) : "";
    return t(key);
  };
  return { text, set, t };
}
