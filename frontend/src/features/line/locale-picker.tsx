"use client";

import { LOCALES, useI18n } from "@/shared/i18n";

/** The languages switched on for this device, by their own names. */
export function LocalePicker({ compact, large }: { compact?: boolean; large?: boolean }) {
  const { locale, setLocale, availableLocales, t } = useI18n();
  const offered = LOCALES.filter((one) => availableLocales.includes(one.code));
  return (
    <div
      className={`ln-langs${compact ? " ln-langs--compact" : ""}${large ? " ln-langs--large" : ""}`}
      role="group"
      aria-label={t("line.field.language")}
    >
      {offered.map((one) => (
        <button key={one.code} type="button" lang={one.code} aria-pressed={locale === one.code} onClick={() => setLocale(one.code)}>
          {one.label}
        </button>
      ))}
    </div>
  );
}
