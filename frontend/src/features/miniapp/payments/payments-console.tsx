"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Skeleton, Tabs, TabsList, TabsTrigger, cn } from "@gerege-systems/ui";
import { ChartPie, FileSpreadsheet, ReceiptText, Undo2, Wallet } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { miniappApi, type DevApp, type Environment } from "@/features/miniapp/api/miniapp";
import { PageHeader } from "@/shell/page-header";
import { useSheetHost } from "@/features/landing/motion";
import { PERM_FINANCE, PERM_PAYMENTS, SECTIONS, environmentOf, sectionPath, withParam, type Section } from "./model";
import { NoPermission, PaymentsState } from "./parts";
import { PaymentsList } from "./payments-list";
import { RefundsList } from "./refunds-list";
import { Statements } from "./statements";
import { Breakdown } from "./breakdown";

const SECTION_ICON: Record<Section, typeof Wallet> = {
  payments: ReceiptText,
  refunds: Undo2,
  statements: FileSpreadsheet,
  breakdown: ChartPie,
};

/** What every section is handed: the environment shown, the organisation's apps, the reader. */
export interface ConsoleContext {
  environment: Environment;
  apps: DevApp[];
  me: string | null;
  /** miniapp.payments: capture, cancel, release, refund. */
  canAct: boolean;
  /** miniapp.finance: CSV exports and statements. */
  canFinance: boolean;
}

/**
 * The developer console's money (docs/developer-platform.md §4.1 «Төлбөр»,
 * «Буцаалт», «Тайлан», «Статистик»): one route per section, so a menu can
 * name each, under one header with the Test / Live switch (`?env=`) that every
 * section reads. Test mode wears a band that says no money moves.
 *
 * What a member may do is decided by the server; the buttons follow
 * `useAccess()` so nobody is offered an action that will be refused.
 */
export function PaymentsConsole({ section }: { section: Section }) {
  const { t } = useI18n();
  const { me, ready, can } = useAccess();
  const host = useSheetHost();
  const [apps, setApps] = useState<DevApp[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  // The query is read after mount: the server render has none, and the first
  // client render must match it.
  const [search, setSearch] = useState<string | null>(null);

  const loadApps = useCallback(async () => {
    try {
      const answer = await miniappApi.listApps();
      setApps(answer.apps || []);
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    setSearch(window.location.search);
    void loadApps();
  }, [loadApps]);

  const anyApproved = apps ? apps.some((app) => app.review_status === "approved") : null;
  const environment = environmentOf(search ?? "", anyApproved);

  function setEnvironment(next: Environment) {
    const query = withParam(window.location.search, "env", next);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query}`);
    setSearch(query);
  }

  const envQuery = withParam("", "env", search !== null && new URLSearchParams(search).get("env") ? environment : null);

  const header = (
    <PageHeader
      icon={<Wallet className="size-5" />}
      title={t("miniapp.payments.title")}
      subtitle={t("miniapp.payments.subtitle")}
      actions={
        <Tabs value={environment} onValueChange={(value) => setEnvironment(value as Environment)}>
          <TabsList variant="pills" aria-label={t("miniapp.payments.environment")}>
            <TabsTrigger value="live" className="motion-press">
              {t("miniapp.environment.live")}
            </TabsTrigger>
            <TabsTrigger value="test" className="motion-press">
              {t("miniapp.environment.test")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      }
    />
  );

  const nav = (
    <nav aria-label={t("miniapp.payments.sections")} className="flex flex-wrap gap-1.5">
      {SECTIONS.map((value) => {
        const Icon = SECTION_ICON[value];
        const current = value === section;
        return (
          <Link
            key={value}
            href={`${sectionPath(value)}${envQuery}`}
            aria-current={current ? "page" : undefined}
            className={cn(
              "motion-press inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2",
              current ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:bg-surface-hover hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {t(`miniapp.payments.section.${value}`)}
          </Link>
        );
      })}
    </nav>
  );

  let body;
  if (error && !apps) {
    body = <PaymentsState error={error} onRetry={() => void loadApps()} />;
  } else if (!apps || !ready || search === null) {
    body = (
      <div className="space-y-3" role="status" aria-label={t("base.message.loading")}>
        <Skeleton variant="card" className="h-20" />
        <Skeleton variant="card" className="h-72" />
      </div>
    );
  } else {
    const ctx: ConsoleContext = { environment, apps, me: me?.id ?? null, canAct: can(PERM_PAYMENTS), canFinance: can(PERM_FINANCE) };
    body =
      section === "payments" ? (
        <PaymentsList key={environment} {...ctx} />
      ) : section === "refunds" ? (
        <RefundsList key={environment} {...ctx} />
      ) : section === "statements" ? (
        ctx.canFinance ? (
          <Statements key={environment} {...ctx} />
        ) : (
          <NoPermission permission={PERM_FINANCE} />
        )
      ) : (
        <Breakdown key={environment} {...ctx} />
      );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5" {...host}>
      {header}
      {nav}
      {environment === "test" && apps ? (
        <Alert variant="warning" title={t("miniapp.payments.test_band_title")}>
          {t("miniapp.payments.test_band_body")}
        </Alert>
      ) : null}
      {body}
    </div>
  );
}
