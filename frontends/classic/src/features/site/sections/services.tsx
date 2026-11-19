"use client";

import { useCopy } from "../copy";
import { Card, Grid, ICONS, Section, SectionHead } from "../kit";
import type { ServiceId } from "../services-data";
import { useSiteConfig } from "../site-config";

const LOOK: Record<ServiceId, { icon: string; accent: string }> = {
  eid: { icon: ICONS.shield, accent: "#0b65de" },
  developer: { icon: ICONS.code, accent: "#1869eb" },
  admin: { icon: ICONS.console, accent: "#9a5a00" },
  dwh: { icon: ICONS.database, accent: "#5b3fc4" },
  backups: { icon: ICONS.backup, accent: "#0b7a6b" },
  monitor: { icon: ICONS.chart, accent: "#b23a26" },
  docs: { icon: ICONS.doc, accent: "#0f1a4a" },
  mcp: { icon: ICONS.sparkle, accent: "#6d3fd6" },
};

/**
 * What runs beside this deployment, at its own addresses (SERVICE_URL_*): a
 * card for each one it names, none for one it does not — a card for a service
 * this deployment does not run would be a promise it cannot keep.
 */
export default function Services() {
  const { text, t } = useCopy();
  const { services } = useSiteConfig();
  if (services.length === 0) return null;
  return (
    <Section id="services">
      <SectionHead
        eyebrow={text("website.service.eyebrow")}
        title={t("website.service.title", { count: services.length })}
        lede={text("website.service.lede")}
      />
      {/* Rows without a gap: four a row when the count divides by four (eight), three otherwise. */}
      <Grid columns={services.length % 4 === 0 ? 4 : 3}>
        {services.map((service) => (
          <a key={service.id} href={service.href} className="[display:grid] [color:inherit]">
            <Card
              icon={LOOK[service.id].icon}
              accent={LOOK[service.id].accent}
              title={t(service.title)}
              body={t(service.body)}
              tag={hostOf(service.href)}
            />
          </a>
        ))}
      </Grid>
    </Section>
  );
}

function hostOf(href: string): string {
  try {
    return new URL(href).host;
  } catch {
    return href;
  }
}
