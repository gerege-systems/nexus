"use client";

import { ARCHITECTURE } from "@/features/landing/content";
import { useI18n } from "@/shared/i18n";

/**
 * How the platform is built, for the reader who has stopped asking whether the
 * sign-in works and started asking what they would be adopting.
 *
 * Built from the same section, heading and card classes as the capability grid
 * above it — no new styling was introduced for any of the sections on this
 * page, only new arrangements of what the page already had.
 */
export default function Architecture({ standalone = false }: { standalone?: boolean }) {
  const { t } = useI18n();
  // On its own page this section is the page, so its title is the h1.
  const Title = standalone ? "h1" : "h2";

  return (
    <section className="gp-section" id="architecture">
      <div className="gp-heading">
        <span>{t("website.arch.eyebrow")}</span>
        <Title>{t("website.arch.title")}</Title>
        <p>{t("website.arch.lede")}</p>
      </div>
      <div className="gp-grid">
        {ARCHITECTURE.map(({ icon: Icon, title, body }, index) => (
          <article key={title} className={index === 2 ? "gp-feature gp-feature--dark" : "gp-feature"}>
            <Icon />
            <h3>{t(title)}</h3>
            <p>{t(body)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
