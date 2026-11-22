"use client";

import { useCallback } from "react";
import { EsignApiError } from "@/features/esign/api";
import { useI18n } from "@/shared/i18n";

/**
 * Turns any thrown value into a message, without the machine code.
 *
 * Only useErrorMessage calls this: the API answers in English, so this raw form
 * puts an English sentence in a Mongolian interface at exactly the moment
 * something has gone wrong. It is the fallback for a code with no translation
 * yet, not something a screen should reach for.
 */
function describeError(err: unknown, fallback: string): string {
  if (err instanceof EsignApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/** The backend's machine code for a thrown value, if it carried one. */
export function errorCode(err: unknown): string | null {
  return err instanceof EsignApiError && err.code !== "UNKNOWN" ? err.code : null;
}

/**
 * Translates a backend failure through the dictionary, keyed by its machine
 * code. An untranslated code falls back to the server's own message, so a new
 * code added on the server still says something useful.
 *
 * Memoised against the locale, and that is not a micro-optimisation: every
 * screen puts this function in the dependency list of the useCallback that
 * loads it. A new identity per render would make that load re-run on every
 * render, so the screens had been leaving it out of the list instead — which is
 * the same bug held one step further away, because a language switched
 * mid-session would then leave the old locale's message on screen.
 */
export function useErrorMessage() {
  const { t } = useI18n();
  return useCallback(
    (err: unknown, fallback?: string): string => {
      if (err instanceof EsignApiError && err.messageKey) return t(err.messageKey);
      const code = errorCode(err);
      if (code) {
        const key = `esign.error.${code}`;
        const translated = t(key);
        if (translated !== key) return translated;
      }
      return describeError(err, fallback ?? t("base.message.error"));
    },
    [t],
  );
}
