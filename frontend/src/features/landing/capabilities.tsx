"use client";

import { CAPABILITIES } from "@/features/landing/content";
import LandingPicture from "@/features/landing/landing-picture";
import { useI18n } from "@/shared/i18n";
import type { LandingImage } from "@/features/landing/landing-media";

/**
 * The four capability cards, as a bento: one wide, one tall, two square.
 *
 * The second card is painted in the accent and stands two rows tall. That is
 * not decoration: an unbroken field of white cards gives the eye nowhere to
 * land, so one card carries the weight — and it is the one with room for a
 * phone, when the deployment supplied the screen to put in it.
 *
 * Each card's picture is the deployment's (LANDING_MEDIA_FILE → `features`, by
 * position). Without one a card shows its icon, which is what every
 * deployment that has not drawn its own gets. The pictures are decorative —
 * the card's heading and sentence say what it is — so their alternative text
 * is empty and a screen reader is not read a description of a drawing.
 */
export default function Capabilities({ images = [] }: { images?: (LandingImage | null)[] }) {
  const { t } = useI18n();

  return (
    <section className="lx-section" id="features" aria-labelledby="lx-features-title">
      <div className="lx-head">
        <span className="lx-eyebrow">{t("website.view.features_eyebrow")}</span>
        <h2 id="lx-features-title">{t("website.view.features_title")}</h2>
        <p>{t("website.view.features_lede")}</p>
      </div>
      <div className="lx-bento">
        {CAPABILITIES.map(({ icon: Icon, title, body }, index) => {
          const image = images[index] ?? null;
          const featured = index === 1;
          return (
            <article key={title} className={`lx-card lx-reveal${featured ? " lx-card--accent" : ""}`}>
              {image ? (
                featured ? (
                  // The featured card's picture is a phone screen: framed as
                  // a phone, and cropped by the card's lower edge.
                  <div className="lx-bento__art">
                    <div className="lx-device lx-device--crop">
                      <LandingPicture image={image} alt="" sizes="(min-width: 1024px) 272px, 60vw" />
                    </div>
                  </div>
                ) : (
                  <LandingPicture
                    image={image}
                    alt=""
                    sizes="(min-width: 1024px) 400px, (min-width: 720px) 45vw, 90vw"
                    className="lx-bento__art"
                  />
                )
              ) : null}
              <div>
                {image ? null : (
                  <span className="lx-card__icon" aria-hidden="true">
                    <Icon />
                  </span>
                )}
                <h3>{t(title)}</h3>
                <p>{t(body)}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
