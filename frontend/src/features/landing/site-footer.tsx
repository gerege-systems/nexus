"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import { DEFAULT_BRAND } from "@/shared/brand";
import { menuHref, type LandingSection } from "@/shared/landing";
import type { Service, ServiceId } from "@/features/landing/services-data";
import { Glyph, I, useSay, type Tone } from "@/shared/landing-kit";

/**
 * The foot of every public page: the mark and what the deployment says it is,
 * the same menu the header carries, the addresses it runs at, and the small
 * print.
 *
 * The menu is passed the same section list the header is, so the two cannot
 * disagree about which pages exist; the addresses are the services the
 * deployment configured (src/features/landing/services-data.ts), after its own.
 */
export default function SiteFooter({ sections = [], services = [] }: { sections?: LandingSection[]; services?: Service[] }) {
  const { t } = useI18n();
  const say = useSay();
  const brand = useBrand();
  const [host, setHost] = useState("");
  useEffect(() => setHost(window.location.host), []);

  // A deployment standing up under its own name says what it stands on. This
  // deployment is that thing, so it says nothing — a footer reading "Gerege
  // Nexus · Powered by Gerege Nexus" would be a line explaining itself to
  // itself.
  const rebranded = brand.name !== DEFAULT_BRAND.name;
  const hosts: [Tone, string][] = [
    ...(host ? [["blue", host] as [Tone, string]] : []),
    ...services
      .filter((service) => service.id !== "eid")
      .map((service) => [HOST_TONE[service.id], new URL(service.href).host] as [Tone, string]),
  ];

  return (
    <footer className="lx-footer">
      <div className="lx-footer__top">
        <div className="lx-footer__about">
          <Link href="/" className="lx-brand">
            {/* The logo is the deployment's address (BRAND_LOGO_URL), often another
                host; the optimiser would fetch it back through itself for 36px. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={brand.logoUrl} alt="" width={36} height={36} loading="lazy" />
            <span>{brand.name}</span>
          </Link>
          <p>{brand.description}</p>
          <span className="lx-wrap">
            <span className="lx-chip t-eid">
              <Glyph d={I.fingerprint} size={13} width={2.4} />
              eID Mongolia
            </span>
            {["Go", "PostgreSQL", "Next.js", "Native"].map((name) => (
              <span key={name} className="lx-chip lx-chip--white t-grey lx-mono">
                {name}
              </span>
            ))}
          </span>
        </div>
        <nav aria-label={t("website.menu.toggle")}>
          <b>{t("website.menu.toggle")}</b>
          {sections.map((section) => {
            const link = menuHref(section);
            return link ? (
              <Link key={section} href={link.href}>
                {t(link.label)}
              </Link>
            ) : null;
          })}
        </nav>
        {hosts.length ? (
          <div>
            <b>{say("Хаягууд", "Addresses")}</b>
            {hosts.map(([tone, name]) => (
              <span key={name} className={`lx-footer__host lx-mono t-${tone}`}>
                <i className="lx-dot" />
                {name}
              </span>
            ))}
          </div>
        ) : null}
        <div>
          <b>{t("website.footer.resources")}</b>
          {/* Only a manual the deployment named (BRAND_DOCS_URL) — see SiteHeader. */}
          {brand.docsUrl ? (
            <a href={brand.docsUrl} target="_blank" rel="noopener noreferrer">
              {t("website.menu.docs")}
            </a>
          ) : null}
          <Link href="/login">{t("website.action.sign_in")}</Link>
        </div>
      </div>
      <div className="lx-footer__bottom">
        <span>
          © 2026 Gerege Systems LLC · {brand.name} · {t("website.message.footer_note")}
        </span>
        {rebranded && <span>{t("website.message.powered_by")}</span>}
      </div>
    </footer>
  );
}

const HOST_TONE: Record<ServiceId, Tone> = { eid: "eid", admin: "amber", dwh: "teal", backups: "red", monitor: "sky", docs: "violet" };
