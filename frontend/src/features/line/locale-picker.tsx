"use client";

import { LOCALES, useI18n } from "@/shared/i18n";

/** The interface languages, by their own names. */
export function LocalePicker({ compact, large }: { compact?: boolean; large?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div
      className={`ln-langs${compact ? " ln-langs--compact" : ""}${large ? " ln-langs--large" : ""}`}
      role="group"
      aria-label={t("line.field.language")}
    >
      {LOCALES.map((one) => (
        <button key={one.code} type="button" lang={one.code} aria-pressed={locale === one.code} onClick={() => setLocale(one.code)}>
          {one.label}
        </button>
      ))}
    </div>
  );
}
