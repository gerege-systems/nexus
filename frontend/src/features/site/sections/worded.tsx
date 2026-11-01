"use client";

import type { TranslationKey } from "@/shared/i18n";

import { useCopy } from "../copy";
import { Card, Checks, Grid, ICONS, Section, SectionHead } from "../kit";
import LandingPicture from "../landing-picture";
import { useSiteConfig } from "../site-config";

/*
 * The sections a deployment words itself — the ones the page had before the
 * 2026-11 design, read from the same `website.*` keys a distribution's
 * brand/copy.json already rewrites, drawn in this design's parts. A card or a
 * line rewritten to an empty string is left out.
 */

type Item = { key: string; icon: string };

function cards(text: ReturnType<typeof useCopy>["text"], prefix: string, items: Item[]) {
  return items
    .map(({ key, icon }) => ({
      key,
      icon,
      title: text(`${prefix}.${key}_title` as TranslationKey),
      body: text(`${prefix}.${key}_body` as TranslationKey),
    }))
    .filter((card) => card.title);
}

export function Capabilities() {
  const { text } = useCopy();
  const items = cards(text, "website.feature", [
    { key: "instant", icon: ICONS.bolt },
    { key: "sso", icon: ICONS.key },
    { key: "passwordless", icon: ICONS.lock },
    { key: "channels", icon: ICONS.phone },
  ]);
  return (
    <Section id="capabilities">
      <SectionHead
        eyebrow={text("website.view.features_eyebrow")}
        title={text("website.view.features_title")}
        lede={text("website.view.features_lede")}
      />
      <Grid columns={items.length >= 4 ? 4 : items.length === 3 ? 3 : 2}>
        {items.map((card) => (
          <Card key={card.key} icon={card.icon} title={card.title} body={card.body} />
        ))}
      </Grid>
    </Section>
  );
}

export function Showcase() {
  const { text } = useCopy();
  const { media } = useSiteConfig();
  const points = [1, 2, 3, 4]
    .map((n) => ({
      title: text(`website.showcase.point_${n}_title` as TranslationKey),
      body: text(`website.showcase.point_${n}_body` as TranslationKey),
    }))
    .filter((point) => point.title);
  return (
    <Section id="showcase">
      <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] [gap:32px] [align-items:center]">
        <div className="[display:flex] [flex-direction:column] [gap:24px]">
          <SectionHead
            eyebrow={text("website.showcase.eyebrow")}
            title={text("website.showcase.title")}
            lede={text("website.showcase.lede")}
          />
          <div className="[display:flex] [flex-direction:column] [gap:14px]">
            {points.map((point, i) => (
              <div key={point.title} className="[display:flex] [gap:14px] [align-items:flex-start]">
                <span className="[width:30px] [height:30px] [flex:none] [border-radius:50%] [background:var(--site-tint)] [color:var(--site-accent)] [font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:700] [display:flex] [align-items:center] [justify-content:center]">
                  {i + 1}
                </span>
                <span className="[display:flex] [flex-direction:column] [gap:3px]">
                  <b className="[font-size:16px] [font-weight:800]">{point.title}</b>
                  {point.body ? <span className="[font-size:14px] [color:#4a5272] [line-height:1.55]">{point.body}</span> : null}
                </span>
              </div>
            ))}
          </div>
        </div>
        {media.showcase.length > 0 ? (
          <div className="[display:flex] [gap:14px] [justify-content:center] [align-items:flex-end]">
            {media.showcase.map((image, i) => (
              <LandingPicture
                key={image.src}
                image={image}
                alt={text(`website.media.showcase_alt_${i + 1}` as TranslationKey)}
                sizes="(max-width: 1000px) 33vw, 200px"
                className="[flex:1_1_0] [max-width:220px]"
                imgClassName="[display:block] [width:100%] [height:auto] [border-radius:24px] [box-shadow:0_30px_60px_-30px_rgba(15,26,74,0.45)]"
              />
            ))}
          </div>
        ) : null}
      </div>
    </Section>
  );
}

export function Technology() {
  const { text } = useCopy();
  const steps = [1, 2, 3]
    .map((n) => ({
      title: text(`website.how.step${n}_title` as TranslationKey),
      body: text(`website.how.step${n}_body` as TranslationKey),
    }))
    .filter((step) => step.title);
  const stack = cards(text, "website.tech", [
    { key: "erp", icon: ICONS.layers },
    { key: "eid", icon: ICONS.shield },
    { key: "sso", icon: ICONS.key },
  ]);
  return (
    <Section id="technology">
      <SectionHead eyebrow={text("website.tech.eyebrow")} title={text("website.tech.title")} lede={text("website.tech.lede")} />
      <Grid columns={3}>
        {steps.map((step, i) => (
          <div
            key={step.title}
            className="[background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:24px] [padding:22px] [display:flex] [flex-direction:column] [gap:10px]"
          >
            <span className="[font-family:var(--font-landing-mono)] [font-size:13px] [font-weight:700] [color:var(--site-accent)]">
              {String(i + 1).padStart(2, "0")}
            </span>
            <b className="[font-size:18px] [font-weight:800] [letter-spacing:-0.02em]">{step.title}</b>
            {step.body ? <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.55]">{step.body}</span> : null}
          </div>
        ))}
      </Grid>
      {stack.length > 0 ? (
        <Grid columns={3}>
          {stack.map((card) => (
            <Card key={card.key} icon={card.icon} title={card.title} body={card.body} />
          ))}
        </Grid>
      ) : null}
    </Section>
  );
}

export function Architecture() {
  const { text } = useCopy();
  const items = cards(text, "website.arch", [
    { key: "modules", icon: ICONS.box },
    { key: "store", icon: ICONS.grid },
    { key: "dag", icon: ICONS.route },
    { key: "catalog", icon: ICONS.sign },
  ]);
  return (
    <Section id="architecture">
      <SectionHead eyebrow={text("website.arch.eyebrow")} title={text("website.arch.title")} lede={text("website.arch.lede")} />
      <Grid columns={items.length >= 4 ? 4 : 3}>
        {items.map((card) => (
          <Card key={card.key} icon={card.icon} title={card.title} body={card.body} />
        ))}
      </Grid>
    </Section>
  );
}

export function Platform() {
  const { text } = useCopy();
  const items = cards(text, "website.depth", [
    { key: "resilience", icon: ICONS.shield },
    { key: "gov", icon: ICONS.key },
    { key: "security", icon: ICONS.lock },
    { key: "ai", icon: ICONS.sparkle },
    { key: "i18n", icon: ICONS.globe },
    { key: "observability", icon: ICONS.chart },
  ]);
  return (
    <Section id="platform">
      <SectionHead eyebrow={text("website.depth.eyebrow")} title={text("website.depth.title")} lede={text("website.depth.lede")} />
      <Grid columns={3}>
        {items.map((card) => (
          <Card key={card.key} icon={card.icon} title={card.title} body={card.body} />
        ))}
      </Grid>
    </Section>
  );
}

export function Trust() {
  const { text } = useCopy();
  const checks = (["website.trust.cookie", "website.trust.rbac", "website.trust.allowlist", "website.trust.audit"] as const)
    .map((key) => text(key))
    .filter(Boolean);
  return (
    <Section id="trust">
      <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] [gap:32px] [align-items:center]">
        <SectionHead
          eyebrow={text("website.view.trust_eyebrow")}
          title={text("website.view.trust_title")}
          lede={text("website.view.trust_lede")}
        />
        <Checks items={checks} />
      </div>
    </Section>
  );
}
