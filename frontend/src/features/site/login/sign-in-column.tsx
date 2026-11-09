"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useI18n, type Locale } from "@/shared/i18n";
import { useT } from "../t";

const LANGS: [Locale, string, string][] = [
  ["mn", "MN", "Монгол"],
  ["en", "EN", "English"],
];

// The sign-in column of the Login design artboard: its top bar (home, help,
// language) around the real sign-in form, and the two notes under it. The
// artboard is light; the form inside follows the theme, so under .dark the
// column takes the theme's card and ink too (white-on-white otherwise).
export default function SignInColumn({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  const t = useT();
  const { locale, setLocale } = useI18n();
  return (
    <div className="[padding:32px_36px] [background:#ffffff] [display:flex] [flex-direction:column] [gap:18px] [overflow-y:auto] dark:bg-card dark:text-foreground">
      <div className="[display:flex] [justify-content:space-between] [align-items:center]">
        <Link
          className="[display:flex] [align-items:center] [gap:8px] [font-size:13.5px] [font-weight:700] [color:#2b3664] dark:text-foreground"
          href="/"
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
          {t("Нүүр")}
        </Link>
        <div className="[display:flex] [gap:8px] [align-items:center]">
          <span
            className="[width:38px] [height:38px] [border-radius:50%] [border:1px_solid_#e6eaf5] [color:#4a5272] [display:flex] [align-items:center] [justify-content:center] dark:border-line dark:text-subtle"
            title={t("Тусламж")}
          >
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
            </svg>
          </span>
          <div
            className="[display:flex] [padding:3px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [border-radius:9999px]"
            role="group"
            aria-label={t("Хэл")}
          >
            {LANGS.map(([k, code, name]) => (
              <button
                key={k}
                className="[height:32px] [padding:0_14px] [border:0] [border-radius:9999px] [font:inherit] [cursor:pointer]"
                type="button"
                onClick={() => setLocale(k)}
                aria-pressed={locale === k}
                title={name}
                style={{
                  background: locale === k ? "#ffffff" : "transparent",
                  color: locale === k ? "var(--site-accent)" : "#4a5272",
                  boxShadow: locale === k ? "0 1px 3px rgba(15,26,74,0.12)" : "none",
                  fontSize: "13px",
                  fontWeight: "800",
                }}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </div>
      {children}
      <div className="[padding:16px] [border-radius:20px] [background:#fff4e0] [border:1px_solid_#fbe3b8] [display:flex] [gap:12px] [align-items:flex-start]">
        <span className="[width:36px] [height:36px] [flex:none] [border-radius:11px] [background:#ffffff] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center]">
          <svg
            aria-hidden="true"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4M7 12h10" />
          </svg>
        </span>
        <div className="[display:flex] [flex-direction:column] [gap:4px]">
          <b className="[font-size:14px] [color:#9a5a00]">
            {t("Элсэх QR ")}
            <code className="[font-family:var(--font-landing-mono)] [font-size:12px]">{"/join/<slug>"}</code>
          </b>
          <span className="[font-size:12.5px] [color:#2b3664] [line-height:1.5]">
            {t("Байгууллага бүр нэг тогтмол QR-тэй — ажилтан уншуулж, маягтаа бөглөөд хүсэлт илгээнэ.")}
          </span>
        </div>
      </div>
      {aside}
      <span className="[margin-top:auto] [text-align:center] [font-size:12px] [color:#5f6989] dark:text-subtle">
        {"© 2026 Gerege Systems LLC"}
      </span>
    </div>
  );
}
