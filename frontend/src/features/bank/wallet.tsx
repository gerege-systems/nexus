"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@gerege-systems/ui";
import { Landmark, Plus, RefreshCw, WalletCards } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shell/brand-context";
import { useSheetHost, useTabDirection } from "@/features/landing/motion";
import { Overview, PeriodSelect, type Period } from "./overview";
import { TransactionsPanel } from "./transactions";
import { AccountsPanel } from "./accounts";
import { WalletSheets, type WalletSheet } from "./wallet-sheets";
import { useHiddenAmounts, useWallet } from "./use-wallet";

export { WALLET_SLUG } from "./use-wallet";

const TABS = ["overview", "transactions", "accounts"] as const;
type Tab = (typeof TABS)[number];

/**
 * A person's own wallet: the financial overview, every movement, the accounts,
 * and the sheets that move money.
 */
export function Wallet() {
  const { t } = useI18n();
  const brand = useBrand();
  const host = useSheetHost();
  const { phase, summary, accounts, recent, activity, refreshing, installing, reload, refresh, install } = useWallet();
  const [hidden, toggleHidden] = useHiddenAmounts();
  const [tab, setTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState<Period>("month");
  const [sheet, setSheet] = useState<WalletSheet | null>(null);
  const direction = useTabDirection(TABS, tab);

  const header = (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
        <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold text-foreground">{t("bank.wallet.title")}</h1>
          <p className="truncate text-sm text-muted">{t("bank.wallet.subtitle")}</p>
        </div>
      </div>
      {phase.kind === "ready" ? (
        <div className="flex items-center gap-2">
          <PeriodSelect period={period} onPeriod={setPeriod} />
          <IconButton
            variant="ghost"
            size="sm"
            aria-label={t("bank.action.refresh")}
            icon={<RefreshCw aria-hidden className={refreshing ? "animate-spin" : undefined} />}
            onClick={() => void refresh()}
          />
        </div>
      ) : null}
    </header>
  );

  if (phase.kind === "loading") {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6" role="status" aria-label={t("base.message.loading")}>
        {header}
        <Skeleton className="h-10 w-80 rounded-full" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Skeleton variant="card" className="h-72 md:col-span-2 xl:row-span-2" />
          <Skeleton variant="card" className="h-36" />
          <Skeleton variant="card" className="h-36" />
          <Skeleton variant="card" className="h-36" />
          <Skeleton variant="card" className="h-36" />
        </div>
      </div>
    );
  }

  if (phase.kind !== "ready" || !summary) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6">
        {header}
        {phase.kind === "off" ? (
          <EmptyState
            className="motion-appear rounded-xl border border-line bg-surface py-16"
            icon={<Landmark />}
            title={t("bank.state.off_title")}
            description={t("bank.state.off_body")}
          />
        ) : phase.kind === "not_installed" ? (
          <EmptyState
            className="motion-appear rounded-xl border border-line bg-surface py-16"
            icon={<WalletCards />}
            title={t("bank.state.not_installed_title")}
            description={t("bank.state.not_installed_body")}
            action={
              <Button variant="primary" loading={installing} onClick={() => void install()}>
                {t("bank.action.turn_on")}
              </Button>
            }
          />
        ) : (
          <ErrorState variant="generic" description={phase.kind === "error" ? phase.message : undefined} onRetry={() => void refresh()} />
        )}
      </div>
    );
  }

  const noAccounts = accounts.length === 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6" {...host}>
      {header}
      {noAccounts ? (
        <EmptyState
          className="motion-appear rounded-xl border border-line bg-surface py-16"
          icon={<WalletCards />}
          title={t("bank.state.no_accounts_title")}
          description={t("bank.state.no_accounts_body")}
          action={
            <Button variant="primary" leadingIcon={<Plus aria-hidden />} onClick={() => setSheet("open")}>
              {t("bank.action.open_account")}
            </Button>
          }
        />
      ) : (
        <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
          <TabsList variant="pills" aria-label={t("bank.wallet.title")}>
            {TABS.map((value) => (
              <TabsTrigger key={value} value={value} className="motion-press">
                {t(`bank.tab.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="overview" className="motion-tab mt-4" data-direction={direction}>
            <Overview
              summary={summary}
              activity={activity}
              recent={recent.slice(0, 5)}
              period={period}
              hidden={hidden}
              onToggleHidden={toggleHidden}
              onPeriod={setPeriod}
              onReceive={() => setSheet("receive")}
              onSend={() => setSheet("send")}
              onRequest={() => setSheet("request")}
              onSeeAll={() => setTab("transactions")}
            />
          </TabsContent>
          <TabsContent value="transactions" className="motion-tab mt-4" data-direction={direction}>
            <TransactionsPanel accounts={accounts.filter((account) => account.status !== "closed")} hidden={hidden} />
          </TabsContent>
          <TabsContent value="accounts" className="motion-tab mt-4" data-direction={direction}>
            <AccountsPanel accounts={accounts} hidden={hidden} onOpen={() => setSheet("open")} />
          </TabsContent>
        </Tabs>
      )}

      <WalletSheets
        sheet={sheet}
        onSheet={setSheet}
        accounts={accounts}
        onChanged={() => void reload()}
        onOpened={() => {
          setTab("accounts");
          void reload();
        }}
      />
    </div>
  );
}
