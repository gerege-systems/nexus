"use client";

import { localizedApp, type StoreApp } from "@/features/store/storefront";
import { useI18n } from "@/shared/i18n";

import { Card, Grid, ICONS, Section, SectionHead } from "../kit";

/**
 * A store deployment's catalogue (LANDING_STOREFRONT): its apps by category.
 * As the whole page ("top") it opens with its own head; under the hero
 * ("below") it is one more section.
 */
export default function Storefront({ apps, hero }: { apps: StoreApp[]; hero: boolean }) {
  const { t, locale } = useI18n();
  const listed = apps.map((app) => localizedApp(app, locale));
  const byCategory = new Map<string, StoreApp[]>();
  for (const app of listed) {
    const key = app.category || t("storefront.category.other");
    byCategory.set(key, [...(byCategory.get(key) ?? []), app]);
  }
  const categories = [...byCategory.entries()].sort((a, b) => a[0].localeCompare(b[0], locale));
  const publishers = new Set(listed.map((app) => app.publisher).filter(Boolean)).size;
  return (
    <>
      {hero ? (
        <section className="[position:relative] [padding:64px_20px_0]">
          <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [align-items:center] [gap:18px] [text-align:center]">
            <span className="[padding:6px_12px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
              {t("storefront.view.eyebrow")}
            </span>
            <h1 className="lp-h1 [margin:0] [font-size:60px] [font-weight:800] [letter-spacing:-0.05em] [line-height:1.04]">
              {t("storefront.view.title_lead")}
              <br />
              <span className="[color:var(--site-accent)]">{t("storefront.view.title_highlight")}</span>
            </h1>
            <p className="[margin:0] [max-width:680px] [font-size:18px] [color:#4a5272] [line-height:1.6]">{t("storefront.view.lede")}</p>
            <div className="[display:flex] [gap:10px] [flex-wrap:wrap] [justify-content:center]">
              <a
                className="[height:52px] [padding:0_24px] [border-radius:9999px] [background:linear-gradient(180deg,_var(--site-accent-2),_var(--site-accent))] [color:#ffffff] [font-size:15px] [font-weight:700] [display:flex] [align-items:center]"
                href="#catalogue"
              >
                {t("storefront.action.browse")}
              </a>
              <a
                className="[height:52px] [padding:0_22px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:15px] [font-weight:700] [display:flex] [align-items:center]"
                href="/login"
              >
                {t("storefront.action.publish")}
              </a>
            </div>
            <div className="[display:flex] [gap:8px] [flex-wrap:wrap] [justify-content:center]">
              {(
                [
                  [listed.length, t("storefront.stat.apps")],
                  [categories.length, t("storefront.stat.categories")],
                  [publishers, t("storefront.stat.publishers")],
                ] as const
              ).map(([count, label]) => (
                <span
                  key={label}
                  className="[display:inline-flex] [gap:6px] [padding:7px_12px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [font-size:13px] [color:#2b3664]"
                >
                  <b>{count}</b>
                  {label}
                </span>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      <Section id="catalogue">
        <SectionHead
          eyebrow={t("storefront.view.catalogue_eyebrow")}
          title={t("storefront.view.catalogue_title")}
          lede={t("storefront.view.catalogue_lede")}
        />
        {categories.map(([category, group]) => (
          <div key={category} className="[display:flex] [flex-direction:column] [gap:12px]">
            <h3 className="[margin:0] [font-size:18px] [font-weight:800]">{category}</h3>
            <Grid columns={3}>
              {group.map((app) => (
                // The id, not the name: what an administrator types to install.
                <Card key={app.id} icon={ICONS.box} title={app.name} body={app.description} tag={`v${app.latest_version}`} />
              ))}
            </Grid>
          </div>
        ))}
      </Section>
    </>
  );
}
