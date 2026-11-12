"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useBrand } from "@/shared/brand-context";
import { useI18n, type TranslationKey } from "@/shared/i18n";

import { BrandMark } from "./brand-mark";
import type { SiteSection } from "./landing";
import type { ServiceId } from "./services-data";
import { useSiteConfig } from "./site-config";
import { useT } from "./t";

const PAGES = [
  ["/about", "Бидний тухай"],
  ["/applications", "Аппууд"],
  ["/console", "Консол"],
  ["/developers", "Хөгжүүлэгчид"],
  ["/architecture", "Архитектур"],
] as const;

const FOOTER_ANCHORS: [SiteSection, TranslationKey][] = [
  ["services", "website.menu.services"],
  ["architecture", "website.menu.architecture"],
  ["platform", "website.menu.platform"],
  ["trust", "website.menu.trust"],
  ["technology", "website.menu.technology"],
];

const DOT: Record<ServiceId, string> = {
  eid: "#0b65de",
  developer: "#1869eb",
  admin: "#9a5a00",
  dwh: "#5b3fc4",
  backups: "#0b7a6b",
  monitor: "#b23a26",
  docs: "#0f1a4a",
  mcp: "#6d3fd6",
};

function hostOf(href: string): string {
  try {
    return new URL(href).host;
  } catch {
    return href;
  }
}

// The footer every public page shares (from the landing design).
export default function SiteFooter() {
  const t = useT();
  const { locale, setLocale, t: tk } = useI18n();
  const brand = useBrand();
  const { pages, sections, services } = useSiteConfig();
  const menu: [string, string][] = pages
    ? PAGES.map(([href, label]) => [href, t(label)])
    : FOOTER_ANCHORS.filter(([section]) => sections.includes(section)).map(([section, label]) => [`/#${section}`, tk(label)]);
  const eid = services.find((service) => service.id === "eid");
  // This site first, then what runs beside it; the colours the design gave each.
  const [host, setHost] = useState("");
  useEffect(() => setHost(window.location.host), []);
  const addresses = [
    { href: "/", title: brand.name, host, dot: "var(--site-accent)" },
    ...services
      .filter((service) => service.id !== "eid")
      .map((service) => ({ href: service.href, title: tk(service.title), host: hostOf(service.href), dot: DOT[service.id] })),
  ];
  return (
    <footer className="[position:relative] [overflow:hidden] [margin-top:88px] [padding:56px_20px_0] [background:#ffffff] [border-top:1px_solid_#e6eaf5]">
      <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:36px]">
        <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1.25fr)_minmax(0,_0.8fr)_minmax(0,_1.05fr)_minmax(0,_1.1fr)] [gap:40px] [align-items:start]">
          <div className="[max-width:360px] [display:flex] [flex-direction:column] [gap:16px]">
            <Link className="[display:flex] [align-items:center] [gap:10px] [color:#0f1a4a]" href="/">
              <BrandMark nameStyle={{ fontSize: "19px" }} />
            </Link>
            <p className="[margin:0] [font-size:14px] [color:#4a5272] [line-height:1.6]">
              {brand.description ||
                t(
                  "Gerege Eco System-ийн хаалттай суурь платформ. Зөвхөн эрх олгосон байгууллага, хэрэглэгчид зориулсан нэгдсэн үйлчилгээ.",
                )}
            </p>
            <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"e-ID Mongolia"}
              </span>
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"Go"}
              </span>
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"PostgreSQL"}
              </span>
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"Next.js"}
              </span>
              <span className="[padding:5px_11px] [border-radius:9999px] [background:#f5f7fc] [border:1px_solid_#e6eaf5] [font-size:12px] [font-weight:700] [color:#2b3664]">
                {"Native"}
              </span>
            </div>
            <span className="[align-self:flex-start] [display:inline-flex] [align-items:center] [gap:8px] [padding:7px_12px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:12.5px] [font-weight:700]">
              <span className="[width:8px] [height:8px] [border-radius:50%] [background:#22c55e]" aria-hidden="true" />
              {t("Хаалттай платформ")}
            </span>
          </div>
          <div className="[display:flex] [flex-direction:column] [gap:13px] [min-width:0]">
            <b className="[font-size:11.5px] [letter-spacing:0.12em] [color:#5f6989] [padding-bottom:10px] [border-bottom:1px_solid_#eceff7]">
              {t("ЦЭС")}
            </b>
            {menu.map(([href, label]) => (
              <Link key={href} className="lp-flink [font-size:14px] [color:#2b3664]" href={href}>
                {label}
              </Link>
            ))}
          </div>
          <div className="[display:flex] [flex-direction:column] [gap:13px] [min-width:0]">
            <b className="[font-size:11.5px] [letter-spacing:0.12em] [color:#5f6989] [padding-bottom:10px] [border-bottom:1px_solid_#eceff7]">
              {t("ХАЯГУУД")}
            </b>
            {addresses.map(({ href, title, host, dot }) => (
              <a key={href} className="lp-flink [display:flex] [gap:10px] [align-items:flex-start] [color:#2b3664]" href={href}>
                <span
                  className="[width:8px] [height:8px] [flex:none] [margin-top:6px] [border-radius:50%]"
                  style={{ background: dot }}
                  aria-hidden="true"
                />
                <span className="[display:flex] [flex-direction:column] [gap:1px] [min-width:0]">
                  <b className="[font-size:13.5px] [font-weight:700]">{title}</b>
                  <span className="[font-family:var(--font-landing-mono)] [font-size:11.5px] [color:#5f6989] [white-space:nowrap]">
                    {host}
                  </span>
                </span>
              </a>
            ))}
          </div>
          <div className="[display:flex] [flex-direction:column] [gap:13px] [min-width:0]">
            <b className="[font-size:11.5px] [letter-spacing:0.12em] [color:#5f6989] [padding-bottom:10px] [border-bottom:1px_solid_#eceff7]">
              {t("НӨӨЦ")}
            </b>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/login">
              {t("Нэвтрэх")}
            </Link>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/privacy">
              {t("Нууцлалын бодлого")}
            </Link>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/terms">
              {t("Үйлчилгээний нөхцөл")}
            </Link>
            <Link className="lp-flink [font-size:14px] [color:#2b3664]" href="/data-deletion">
              {t("Мэдээлэл устгуулах")}
            </Link>
            {brand.docsUrl ? (
              <a className="lp-flink [font-size:14px] [color:#2b3664]" href={brand.docsUrl}>
                {t("Баримт бичиг")}
              </a>
            ) : null}
            {brand.youtubeUrl ? (
              <a className="lp-flink [font-size:14px] [color:#2b3664]" href={brand.youtubeUrl} target="_blank" rel="noopener noreferrer">
                {"YouTube"}
              </a>
            ) : null}
            <a className="lp-flink [font-size:14px] [color:#2b3664]" href={eid?.href ?? "https://eidmongolia.mn/"}>
              {brand.eid.name}
            </a>
            <div className="[margin-top:6px] [padding:16px] [border-radius:18px] [background:#fff4e0] [border:1px_solid_#fbe3b8] [display:flex] [flex-direction:column] [gap:6px]">
              <b className="[display:flex] [align-items:center] [gap:8px] [font-size:14px] [color:#0f1a4a]">
                <span className="[color:#9a5a00] [display:flex]">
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
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </span>
                {t("Эмзэг байдал олсон уу?")}
              </b>
              <span className="[font-size:12.5px] [color:#4a5272] [line-height:1.5]">
                {t("Нийтийн issue-д биш, хувийн журмаар мэдээлнэ үү.")}
              </span>
              <a
                className="[font-family:var(--font-landing-mono)] [font-size:12.5px] [font-weight:600] [color:#9a5a00]"
                href="mailto:security@gerege.mn"
              >
                {"security@gerege.mn →"}
              </a>
            </div>
          </div>
        </div>
        <div className="[padding:20px_0] [border-top:1px_solid_#eceff7] [display:flex] [justify-content:space-between] [align-items:center] [gap:12px] [flex-wrap:wrap] [font-size:12.5px] [color:#5f6989]">
          <span>
            © {new Date().getFullYear()} Gerege Systems LLC · {tk("website.message.footer_note")}
          </span>
          <span
            className="[display:flex] [padding:3px] [border-radius:10px] [background:#f5f7fc] [border:1px_solid_#e6eaf5]"
            role="group"
            aria-label={t("Хэл")}
          >
            {(
              [
                ["mn", "MN Монгол"],
                ["en", "EN English"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setLocale(k)}
                aria-pressed={(locale === "mn") === (k === "mn")}
                className={
                  (locale === "mn") === (k === "mn")
                    ? "[padding:4px_10px] [border:0] [border-radius:8px] [font:inherit] [cursor:pointer] [background:#ffffff] [color:var(--site-accent)] [font-weight:700] [box-shadow:0_1px_2px_rgba(15,26,74,0.08)]"
                    : "[padding:4px_10px] [border:0] [border-radius:8px] [font:inherit] [cursor:pointer] [background:transparent] [color:inherit]"
                }
              >
                {label}
              </button>
            ))}
          </span>
        </div>
      </div>
      <div
        className="lp-fwater [max-width:1240px] [margin:0_auto] [text-align:center] [font-size:148px] [font-weight:800] [letter-spacing:-0.05em] [line-height:0.8] [white-space:nowrap] [background:linear-gradient(180deg,_#e3e9f8_0%,_rgba(227,233,248,0)_92%)] [-webkit-background-clip:text] [color:transparent] [pointer-events:none] [user-select:none] [padding-top:6px]"
        aria-hidden="true"
        style={{ backgroundClip: "text" }}
      >
        {brand.name.toUpperCase()}
      </div>
    </footer>
  );
}
