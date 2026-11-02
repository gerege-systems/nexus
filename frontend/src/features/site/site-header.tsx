"use client";

import Link from "next/link";

import { useI18n, type TranslationKey } from "@/shared/i18n";
import LanguageSwitcher from "@/shell/language-switcher";

import { BrandMark } from "./brand-mark";
import type { SiteSection } from "./landing";
import { useSiteConfig } from "./site-config";

import SignInButton from "./sign-in-button";
import { useT } from "./t";

// The platform's own pages, in a deployment that kept the default page.
const NAV = [
  ["/subsystems", "Дэд системүүд"],
  ["/identity", "Танилт"],
  ["/security", "Аюулгүй байдал"],
  ["/applications", "Аппууд"],
  ["/console", "Консол"],
  ["/architecture", "Архитектур"],
  ["/developers", "Хөгжүүлэгчид"],
] as const;

// Elsewhere the menu jumps to the sections the page draws, named in the
// deployment's words (website.menu.*, brand/copy.json).
const ANCHORS: [SiteSection, TranslationKey][] = [
  ["services", "website.menu.services"],
  ["architecture", "website.menu.architecture"],
  ["platform", "website.menu.platform"],
  ["trust", "website.menu.trust"],
  ["technology", "website.menu.technology"],
];

const item = {
  height: "38px",
  padding: "0 12px",
  whiteSpace: "nowrap",
  borderRadius: "9999px",
  color: "#2b3664",
  fontSize: "13.5px",
  fontWeight: "600",
  display: "flex",
  alignItems: "center",
} as const;
const current = {
  ...item,
  background: "#ffffff",
  boxShadow: "0 1px 3px rgba(15,26,74,0.1)",
  color: "var(--site-accent)",
  fontWeight: "700",
} as const;

// The header every public page shares (from the landing design). `active` is
// the page's own address, drawn as the current menu item.
export default function SiteHeader({ active }: { active: string }) {
  const t = useT();
  const { t: tk } = useI18n();
  const { pages, sections } = useSiteConfig();
  const links: [string, string][] = pages
    ? NAV.map(([href, label]) => [href, t(label)])
    : ANCHORS.filter(([section]) => sections.includes(section)).map(([section, label]) => [`/#${section}`, tk(label)]);
  return (
    <div className="lp-sticky" style={{ position: "sticky", top: "0", zIndex: "20", padding: "16px 20px 0" }}>
      <header
        className="lp-head"
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          height: "68px",
          boxSizing: "border-box",
          padding: "0 10px 0 16px",
          background: "rgba(255,255,255,0.92)",
          border: "1px solid #e6eaf5",
          borderRadius: "9999px",
          boxShadow: "0 8px 30px rgba(15,26,74,0.08)",
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <Link href="/" className="lp-brand" style={{ display: "flex", alignItems: "center", gap: "10px", color: "#0f1a4a" }}>
          <BrandMark nameClass="si-brand" nameStyle={{ fontSize: "18px" }} />
        </Link>
        {links.length > 0 ? (
          <nav className="lp-links lp-nav" aria-label={t("Цэс")} style={{ display: "flex", justifyContent: "center" }}>
            <div
              style={{
                display: "flex",
                gap: "2px",
                padding: "4px",
                background: "#f5f7fc",
                border: "1px solid #e6eaf5",
                borderRadius: "9999px",
              }}
            >
              {links.map(([href, label]) => (
                <Link key={href} href={href} aria-current={href === active ? "page" : undefined} style={href === active ? current : item}>
                  {label}
                </Link>
              ))}
            </div>
          </nav>
        ) : (
          <span />
        )}
        <div className="lp-acts [justify-self:end] [display:flex] [align-items:center] [gap:10px]">
          <span className="lx-lang">
            <LanguageSwitcher />
          </span>
          <SignInButton />
        </div>
      </header>
    </div>
  );
}
