"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, BookOpen, Code2, Fingerprint, Library } from "lucide-react";

import { describeError } from "@/shared/api/error";
import { api } from "@/shell/api";
import type { OAuth2Scope } from "@/shared/api/client";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import type { EIDProvider } from "@/shared/eid-provider";
import { useDeveloperDocs } from "@/features/dev/developer-console";
import { Bullets, Cards, DevPage, DevSide, KV, Label, Notice, Panel, SideAction, SideInfo, SideTitle } from "@/features/dev/dev-kit";

// The CA's API follows the configured identity service; the SDKs are Gerege's.
const sdks = (eid: EIDProvider) => [
  ["iOS SDK (Swift)", "https://gitlab.gerege.mn/products/nexus-line/ca-gerege-mn/-/tree/main/ios/ios-sdk"],
  ["Android SDK (Kotlin)", "https://gitlab.gerege.mn/products/nexus-line/ca-gerege-mn/-/tree/main/android/android-sdk"],
  [`${eid.caName} API (v3)`, `https://${eid.host}/.well-known/eid`],
  ["Gerege wallet (iOS / Android)", "https://gitlab.gerege.mn/products/nexus-line/gerege-eid-mobile"],
  ["Gerege desktop", "https://gitlab.gerege.mn/products/nexus-line/gerege-eid-desktop"],
];

export default function DocsPage() {
  const { t, locale } = useI18n();
  const brand = useBrand();
  const { docsBase } = useDeveloperDocs();
  const [endpoints, setEndpoints] = useState<Record<string, string>>({});
  const [scopes, setScopes] = useState<OAuth2Scope[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([api.getSSOClientEndpoints(), api.getSSOClientScopes()])
      .then(([found, answer]) => {
        if (controller.signal.aborted) return;
        setEndpoints(found);
        setScopes(answer.scopes);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setFailure(describeError(error, t, t("developer.docs.load_failed")));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoaded(true);
      });
    return () => controller.abort();
  }, [t]);

  // While loading, after a failure, or with nothing registered: one line instead of the rows.
  const rowsOr = (rows: [string, ReactNode, { mono?: boolean }?][]) =>
    !loaded ? (
      <Panel>
        <p role="status" className="pt-2.5 text-[13px] text-subtle">
          {t("base.message.loading")}
        </p>
      </Panel>
    ) : rows.length ? (
      <KV rows={rows} />
    ) : failure ? null : (
      <Panel>
        <p className="pt-2.5 text-[13px] text-subtle">{t("developer.docs.empty")}</p>
      </Panel>
    );

  return (
    <DevPage path="/dev/docs" title={t("developer.docs.title")} sub={t("developer.docs.sub")}>
      {failure ? <Notice tone="danger">{failure}</Notice> : null}

      {/* The documentation lives on the docs site; the walkthroughs are this site's public pages. */}
      <Label>{t("developer.docs.walkthroughs")}</Label>
      <Cards
        items={[
          ...(docsBase
            ? [
                {
                  icon: <Library />,
                  tone: "amber" as const,
                  title: t("developer.docs.site"),
                  text: t("developer.docs.site_lead"),
                  href: `${docsBase}/docs`,
                },
              ]
            : []),
          {
            icon: <ArrowRight />,
            tone: "green" as const,
            title: t("developer.docs.start"),
            text: t("developer.docs.start_text"),
            href: "/dev/start",
          },
          {
            icon: <Fingerprint />,
            tone: "blue" as const,
            title: t("developer.docs.eid_guide"),
            text: t("developer.docs.eid_guide_text"),
            href: "/dev/eid",
          },
          {
            icon: <Code2 />,
            tone: "violet" as const,
            title: t("developer.docs.build"),
            text: t("developer.docs.build_text"),
            href: "/dev/build",
          },
        ]}
      />

      {/* The deployment's own guides (BRAND_DOCS_URL) come first: this page is
          the reference for signing in, and an integrator who came for payments
          or mini apps needs the manual, not the OIDC endpoints. */}
      {brand.docsUrl ? (
        <>
          <Label>{t("developer.docs.guides")}</Label>
          <Cards
            items={[
              { icon: <BookOpen />, title: t("developer.docs.open_guides"), text: t("developer.docs.guides_lead"), href: brand.docsUrl },
            ]}
          />
        </>
      ) : null}

      <Label note={t("developer.docs.oidc_note")}>{t("developer.docs.oidc")}</Label>
      {rowsOr(
        Object.entries(endpoints).map(([key, url]) => [
          key,
          <a key={key} href={url} target="_blank" rel="noreferrer" className="text-accent">
            {url}
          </a>,
          { mono: true },
        ]),
      )}

      <Label>{t("developer.docs.scopes")}</Label>
      {rowsOr(
        scopes.map((scope) => [
          scope.name,
          (locale === "mn" && scope.description_mn ? scope.description_mn : scope.description) +
            (scope.sensitive ? ` · ${t("developer.docs.sensitive")}` : ""),
        ]),
      )}

      <Label>{t("developer.docs.eid")}</Label>
      <Bullets items={[t("developer.docs.eid_lead")]} />

      <Label>{t("developer.docs.sdks")}</Label>
      <Bullets
        items={sdks(brand.eid).map(([label, url]) => (
          <span key={url} className="break-all">
            <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-accent">
              {label}
            </a>{" "}
            <span className="text-subtle">— {url}</span>
          </span>
        ))}
      />

      <DevSide>
        <SideTitle title={t("developer.docs.side_title")} sub={t("developer.docs.side_sub")} />
        <SideInfo rows={[[t("developer.docs.flow"), "authorization_code + PKCE"]]} />
        <SideAction tone="primary" href="/dev/apps">
          {t("developer.section.apps")}
        </SideAction>
        <SideAction href="/dev/ca">{t("developer.overview.apply_ca")}</SideAction>
      </DevSide>
    </DevPage>
  );
}
