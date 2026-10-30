"use client";

import { Activity, BookOpen, Check, Database, KeyRound, RotateCcw } from "lucide-react";

import { Digits } from "@/features/landing/hero";
import { useI18n } from "@/shared/i18n";

/**
 * How it works: the three steps from signing in to working — eID says who you
 * are, the organisation what you may do, and the apps open on that session.
 *
 * Each step carries a small drawing of itself. They are decorative
 * (aria-hidden); the step's words say everything the drawing does.
 */
export default function Technology() {
  const { t } = useI18n();

  return (
    <section className="lx-section" id="technology" aria-labelledby="lx-tech-title">
      <div className="lx-head">
        <span className="lx-eyebrow">{t("website.tech.eyebrow")}</span>
        <h2 id="lx-tech-title">{t("website.tech.title")}</h2>
        <p>{t("website.tech.lede")}</p>
      </div>
      <ol className="lx-how">
        <li className="lx-reveal">
          <div className="lx-how__art lx-how__art--accent" aria-hidden="true">
            <span className="lx-how__qr">
              {QR.map((on, index) => (
                <i key={index} className={on === 2 ? "is-accent" : on ? "is-on" : undefined} />
              ))}
            </span>
            <span className="lx-how__code">
              <small>{t("website.how.code")}</small>
              <Digits code="07131" className="lx-digits lx-digits--sm" />
              <span className="lx-mock__pin">{t("website.hero.mock_approve")}</span>
            </span>
          </div>
          <Step n={1} tone="eid" title={t("website.how.step1_title")} body={t("website.how.step1_body")} />
        </li>
        <li className="lx-reveal">
          <div className="lx-how__art lx-how__art--teal" aria-hidden="true">
            <span className="lx-how__orgs">
              <span className="is-chosen">
                <i>{initials(t("website.hero.mock_org"))}</i>
                {t("website.hero.mock_org")}
                <Check />
              </span>
              <span>
                <i>{initials(t("website.how.org_other"))}</i>
                {t("website.how.org_other")}
              </span>
              <small>{t("website.how.role")}</small>
            </span>
          </div>
          <Step n={2} tone="teal" title={t("website.how.step2_title")} body={t("website.how.step2_body")} />
        </li>
        <li className="lx-reveal">
          <div className="lx-how__art" aria-hidden="true">
            <span className="lx-how__apps">
              <span>
                <span className="lx-ico lx-ico--accent">
                  <KeyRound />
                </span>
              </span>
              <span>
                <span className="lx-ico lx-ico--teal">
                  <Database />
                </span>
              </span>
              <span>
                <span className="lx-ico lx-ico--sky">
                  <Activity />
                </span>
              </span>
              <span>
                <span className="lx-ico lx-ico--amber">
                  <RotateCcw />
                </span>
              </span>
              <span>
                <span className="lx-ico lx-ico--violet">
                  <BookOpen />
                </span>
              </span>
              <span className="is-done">
                <Check />
              </span>
            </span>
          </div>
          <Step n={3} tone="accent" title={t("website.how.step3_title")} body={t("website.how.step3_body")} />
        </li>
      </ol>
    </section>
  );
}

function Step({ n, tone, title, body }: { n: number; tone: string; title: string; body: string }) {
  return (
    <div className="lx-how__text">
      <span className="lx-how__title">
        <span className={`lx-how__n lx-how__n--${tone}`} aria-hidden="true">
          {n}
        </span>
        <h3>{title}</h3>
      </span>
      <p>{body}</p>
    </div>
  );
}

/** "Танай байгууллага" → "ТБ". */
function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

// A 5×5 code: 1 ink, 2 the eID blue, 0 blank.
const QR = [1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 2, 2, 2, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1];
