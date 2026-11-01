"use client";

import Link from "next/link";

import LanguageSwitcher from "@/shell/language-switcher";

import SignInButton from "./sign-in-button";
import { useT } from "./t";

const NAV = [
  ["/subsystems", "Дэд системүүд"],
  ["/identity", "Танилт"],
  ["/security", "Аюулгүй байдал"],
  ["/applications", "Аппууд"],
  ["/console", "Консол"],
  ["/architecture", "Архитектур"],
  ["/developers", "Хөгжүүлэгчид"],
] as const;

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
const current = { ...item, background: "#ffffff", boxShadow: "0 1px 3px rgba(15,26,74,0.1)", color: "#1869eb", fontWeight: "700" } as const;

// The header every public page shares (from the landing design). `active` is
// the page's own address, drawn as the current menu item.
export default function SiteHeader({ active }: { active: string }) {
  const t = useT();
  return (
    <div style={{ position: "sticky", top: "0", zIndex: "20", padding: "16px 20px 0" }}>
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
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: "10px", color: "#0f1a4a" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the 3D mark is a small static file */}
          <img src="/brand.webp" width={34} height={34} alt="Gerege Nexus" />
          <b className="si-brand" style={{ fontSize: "18px", fontWeight: "800", letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>
            Gerege <span style={{ color: "#1869eb" }}>Nexus</span>
          </b>
        </Link>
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
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} aria-current={href === active ? "page" : undefined} style={href === active ? current : item}>
                {t(label)}
              </Link>
            ))}
          </div>
        </nav>
        <div className="[justify-self:end] [display:flex] [align-items:center] [gap:10px]">
          <span className="lx-lang">
            <LanguageSwitcher />
          </span>
          <SignInButton />
        </div>
      </header>
    </div>
  );
}
