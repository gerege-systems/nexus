"use client";

import { PLATFORM_DEPTH } from "@/features/landing/content";
import { useI18n } from "@/shared/i18n";

/**
 * Six shared capabilities implemented by the base runtime: resilience, state
 * connectors, security controls, AI endpoints, locale fallback and
 * instrumentation. External integrations still require deployment config.
 *
 * These are the sections a reader evaluating the platform against building it
 * themselves actually weighs, which is why they come last — by this point the
 * question has moved from "does it work" to "what would I not have to write".
 */
export default function PlatformDepth({ standalone = false }: { standalone?: boolean }) {
  const { t } = useI18n();
  // On its own page this section is the page, so its title is the h1.
  const Title = standalone ? "h1" : "h2";

  return (
    <section className="lx-section" id="platform" aria-labelledby="lx-platform-title">
      <div className="lx-head">
        <span className="lx-eyebrow">{t("website.depth.eyebrow")}</span>
        <Title id="lx-platform-title">{t("website.depth.title")}</Title>
        <p>{t("website.depth.lede")}</p>
      </div>
      <div className="lx-grid3">
        {PLATFORM_DEPTH.map(({ icon: Icon, title, body }, index) => (
          <article key={title} className={`lx-card lx-reveal${index === 3 ? " lx-card--accent" : ""}`}>
            <span className="lx-card__icon" aria-hidden="true">
              <Icon />
            </span>
            <h3>{t(title)}</h3>
            <p>{t(body)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
