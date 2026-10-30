"use client";

import { useEffect, useState } from "react";
import { describeError } from "@/shared/api/error";
import { ArrowUpRight, BookOpen } from "lucide-react";

import { Alert, Card, CardHeader, Skeleton, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@gerege-systems/ui";
import { api } from "@/shell/api";
import type { OAuth2Scope } from "@/shared/api/client";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import type { EIDProvider } from "@/shared/eid-provider";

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
  const { eid } = brand;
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

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-lg bg-accent-soft text-accent grid place-content-center shrink-0">
          <BookOpen className="w-5 h-5" />
        </span>
        <h1 className="text-xl font-semibold text-foreground">{t("developer.docs.title")}</h1>
      </header>

      {failure && (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      )}

      {/* The deployment's own guides (BRAND_DOCS_URL) come first: this page is
          the reference for signing in, and an integrator who came for payments
          or mini apps needs the manual, not the OIDC endpoints. */}
      {brand.docsUrl ? (
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
            <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("developer.docs.guides")}</h2>
          </CardHeader>
          <div className="p-4 space-y-3">
            <p className="text-sm text-muted">{t("developer.docs.guides_lead")}</p>
            <a
              href={brand.docsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-medium text-accent"
            >
              {t("developer.docs.open_guides")} <ArrowUpRight className="w-4 h-4" aria-hidden />
            </a>
          </div>
        </Card>
      ) : null}

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("developer.docs.oidc")}</h2>
        </CardHeader>
        <p className="px-4 pt-4 text-sm text-muted">{t("developer.docs.oidc_lead")}</p>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("developer.docs.endpoint")}</TableHead>
              <TableHead>{t("developer.docs.url")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Object.entries(endpoints).map(([key, url], index) => (
              <TableRow key={index}>
                <TableCell>
                  <code className="text-xs">{key}</code>
                </TableCell>
                <TableCell>
                  <a href={url} target="_blank" rel="noreferrer" className="text-accent break-all">
                    {url}
                  </a>
                </TableCell>
              </TableRow>
            ))}
            {!loaded && (
              <TableRow>
                <TableCell colSpan={2}>
                  <div role="status" aria-busy="true" className="space-y-3 py-2">
                    <span className="sr-only">{t("base.message.loading")}</span>
                    <Skeleton className="h-4" />
                    <Skeleton className="h-4" />
                  </div>
                </TableCell>
              </TableRow>
            )}
            {loaded && !failure && Object.entries(endpoints).length === 0 && (
              <TableRow>
                <TableCell colSpan={2} className="py-8 text-center text-foreground-muted">
                  {t("developer.docs.empty")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("developer.docs.scopes")}</h2>
        </CardHeader>
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("developer.docs.scope")}</TableHead>
              <TableHead>{t("developer.docs.description")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {scopes.map((scope, index) => (
              <TableRow key={index}>
                <TableCell>
                  <code className="text-xs">{scope.name}</code>
                </TableCell>
                <TableCell>{locale === "mn" && scope.description_mn ? scope.description_mn : scope.description}</TableCell>
              </TableRow>
            ))}
            {!loaded && (
              <TableRow>
                <TableCell colSpan={2}>
                  <div role="status" aria-busy="true" className="space-y-3 py-2">
                    <span className="sr-only">{t("base.message.loading")}</span>
                    <Skeleton className="h-4" />
                    <Skeleton className="h-4" />
                  </div>
                </TableCell>
              </TableRow>
            )}
            {loaded && !failure && scopes.length === 0 && (
              <TableRow>
                <TableCell colSpan={2} className="py-8 text-center text-foreground-muted">
                  {t("developer.docs.empty")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("developer.docs.eid")}</h2>
        </CardHeader>
        <p className="px-4 py-4 text-sm text-muted">{t("developer.docs.eid_lead")}</p>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("developer.docs.sdks")}</h2>
        </CardHeader>
        <ul className="p-4 space-y-2 text-sm">
          {sdks(eid).map(([label, url]) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer" className="text-accent">
                {label}
              </a>{" "}
              <span className="text-muted break-all">— {url}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
