"use client";

import { CAPABILITIES, TRUST_POINTS } from "@/features/landing/content";
import { useI18n } from "@/shared/i18n";

/**
 * Security: the claim, the standards it rests on as chips, and the four ways
 * it is kept, as cards.
 */
export default function Trust({ standalone = false }: { standalone?: boolean }) {
  const { t } = useI18n();
  // On its own page this section is the page, so its title is the h1.
  const Title = standalone ? "h1" : "h2";

  return (
    <section className="lx-section lx-split" id="trust" aria-labelledby="lx-trust-title">
      <div className="lx-split__lead">
        <span className="lx-eyebrow lx-eyebrow--teal">{t("website.view.trust_eyebrow")}</span>
        <Title id="lx-trust-title">{t("website.view.trust_title")}</Title>
        <p>{t("website.view.trust_lede")}</p>
        <ul className="lx-chips">
          {TRUST_POINTS.map((point) => (
            <li key={point}>{t(point)}</li>
          ))}
        </ul>
      </div>
      <div className="lx-quad">
        {CAPABILITIES.map(({ icon: Icon, tone, title, body }) => (
          <div key={title} className="lx-quad__card">
            <Icon className={`lx-tone--${tone}`} aria-hidden="true" />
            <h3>{t(title)}</h3>
            <p>{t(body)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
