"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, FileSignature, KeyRound, BookOpen, Store } from "lucide-react";

import { Card, CardHeader } from "@gerege-systems/ui";
import { api } from "@/shell/api";
import { request } from "@/shared/api/client";
import { miniappConsoleApi } from "@/features/miniapp/api/miniapp-console";
import { describeError } from "@/shared/api/error";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";

type Receipt = { id: string; status: string };

export default function DeveloperOverview() {
  const { t } = useI18n();
  const brand = useBrand();
  const [name, setName] = useState("");
  // Only on a deployment that carries the mini app module (a distribution's;
  // the core has none): elsewhere the card would describe a store entry that
  // does not exist.
  const [miniapps, setMiniapps] = useState(false);
  const [clients, setClients] = useState<number | null>(null);
  const [applications, setApplications] = useState<number | null>(null);
  const [issuer, setIssuer] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getMe()
      .then((me) => setName(me.name || me.email))
      .catch(() => {});
    api
      .getSSOClients()
      .then((list) => setClients(list.length))
      .catch((e: Error) => setError(describeError(e, t)));
    request<Receipt[]>("/me/rp-applications")
      .then((list) => setApplications(list.length))
      .catch(() => setApplications(0));
    api
      .getSSOClientEndpoints()
      .then((ep) => setIssuer(ep.issuer || ""))
      .catch(() => {});
    miniappConsoleApi.served().then(setMiniapps);
  }, [t]);

  const tiles = [
    { label: t("developer.overview.clients"), value: clients, href: "/dev/apps" },
    { label: t("developer.overview.applications"), value: applications, href: "/dev/ca" },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">{t("developer.overview.welcome", { name })}</h1>
        <p className="text-sm text-muted mt-1 max-w-2xl">{t("developer.overview.lead")}</p>
      </header>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <Link key={tile.href} href={tile.href} className="bg-surface rounded-lg border border-line p-4 hover:bg-surface-2 transition">
            <small className="block text-muted">{tile.label}</small>
            <strong className="block text-3xl font-semibold text-foreground mt-1">{tile.value ?? "…"}</strong>
          </Link>
        ))}
        <div className="bg-surface rounded-lg border border-line p-4">
          <small className="block text-muted">{t("developer.overview.issuer")}</small>
          <code className="block text-sm text-foreground mt-2 break-all">{issuer || "…"}</code>
        </div>
      </div>
      {miniapps && (
        <Card padding="none" className="overflow-hidden">
          <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
            <span className="text-accent">
              <Store className="w-5 h-5" aria-hidden />
            </span>
            <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("developer.miniapp.title")}</h2>
          </CardHeader>
          <div className="p-4 space-y-3">
            <p className="text-sm text-muted max-w-2xl">{t("developer.miniapp.lead")}</p>
            {/* The guides are the deployment's (BRAND_DOCS_URL); none named, no link. */}
            {brand.docsUrl ? (
              <a
                href={brand.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-accent"
              >
                {t("developer.miniapp.docs")} <ArrowUpRight className="w-4 h-4" aria-hidden />
              </a>
            ) : null}
          </div>
        </Card>
      )}
      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("developer.overview.quick")}</h2>
        </CardHeader>
        <div className="p-4 grid gap-3 sm:grid-cols-3">
          {[
            { href: "/dev/apps", icon: <KeyRound className="w-5 h-5" />, label: t("developer.overview.new_app") },
            { href: "/dev/ca", icon: <FileSignature className="w-5 h-5" />, label: t("developer.overview.apply_ca") },
            { href: "/dev/docs", icon: <BookOpen className="w-5 h-5" />, label: t("developer.overview.read_docs") },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 rounded-lg border border-line px-4 py-3 hover:bg-surface-2 transition"
            >
              <span className="text-accent">{item.icon}</span>
              <span className="text-sm font-medium text-foreground">{item.label}</span>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
