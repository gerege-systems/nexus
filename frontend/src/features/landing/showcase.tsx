"use client";

import LandingPicture from "@/features/landing/landing-picture";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { LandingImage } from "@/features/landing/landing-media";

/**
 * The product, shown: up to three of the deployment's own phone screens, and
 * four short points beside them.
 *
 * Drawn only when the deployment supplied the screens (LANDING_MEDIA_FILE →
 * `showcase`). This image cannot know what any one deployment's app looks like,
 * and a stock phone in its place would be advertising a product nobody built.
 *
 * The points are numbered rather than given icons: their wording is the
 * deployment's (copy.json), and an icon chosen here would be a guess at what a
 * deployment will say — a wallet's "send and receive" under a fingerprint.
 */
const POINTS: { title: TranslationKey; body: TranslationKey }[] = [
  { title: "website.showcase.point_1_title", body: "website.showcase.point_1_body" },
  { title: "website.showcase.point_2_title", body: "website.showcase.point_2_body" },
  { title: "website.showcase.point_3_title", body: "website.showcase.point_3_body" },
  { title: "website.showcase.point_4_title", body: "website.showcase.point_4_body" },
];

const ALTS: TranslationKey[] = ["website.media.showcase_alt_1", "website.media.showcase_alt_2", "website.media.showcase_alt_3"];

export default function Showcase({ images = [] }: { images?: LandingImage[] }) {
  const { t } = useI18n();
  if (images.length === 0) return null;

  return (
    <section className="lx-section lx-section--tint" id="showcase" aria-labelledby="lx-showcase-title">
      <div className="lx-showcase">
        <div>
          <div className="lx-head lx-head--start">
            <span className="lx-eyebrow">{t("website.showcase.eyebrow")}</span>
            <h2 id="lx-showcase-title">{t("website.showcase.title")}</h2>
            <p>{t("website.showcase.lede")}</p>
          </div>
          <ol className="lx-points">
            {POINTS.map(({ title, body }, index) => (
              <li key={title} className="lx-reveal">
                <span className="lx-points__n" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <b>{t(title)}</b>
                  <p>{t(body)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="lx-phones">
          {images.map((image, index) => (
            <div key={image.src} className="lx-device lx-reveal">
              <LandingPicture image={image} alt={t(ALTS[index])} sizes="(min-width: 720px) 248px, 176px" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
