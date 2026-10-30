"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import "@/shared/i18n/apps/bank";
import { useState, type ReactNode } from "react";
import { Button, Card, Skeleton, cn } from "@gerege-systems/ui";
import { CircleAlert, Landmark, Plus, WalletCards } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { appear } from "@/features/landing/motion/appear";
import { IconChip } from "@/features/overview/parts";
import { MoneyCards, PeriodSelect, RecentMovements, type Period } from "@/features/bank/overview";
import { TransactionsPanel } from "@/features/bank/transactions";
import { WalletSheets, type WalletSheet } from "@/features/bank/wallet-sheets";
import { useHiddenAmounts, useWallet } from "@/features/bank/use-wallet";
import { useDashboardDesign } from "@/shell/theme";
import { PersonHome, type HomeNav, type MoneySlots } from "./person-home";
import { PersonHomeV2 } from "./person-home-v2";
import type { PersonHomeData } from "./use-person-home";

/**
 * The person's home with the wallet in it: the wallet's own money cards at
 * the top, fed by GET /bank/me/summary and the accounts, and its movements
 * beside the home's activity.
 *
 * Loaded on demand by the page (next/dynamic) once GET /person/apps has said
 * the person holds the wallet — so a deployment without one never downloads
 * the wallet's code or dictionary, and never sends a request to /bank. The
 * data, the cards and the sheets are the wallet screen's own
 * (src/features/bank); nothing here re-implements them.
 *
 * The wallet answering 503 (switched off, or no ledger behind it) is a calm
 * note above the account cards rather than an error: the person did nothing
 * wrong, and the rest of their home is all there.
 */
export default function WalletHome({ home }: { home: PersonHomeData }) {
  const wallet = useWallet();
  const design = useDashboardDesign();
  const [hidden, toggleHidden] = useHiddenAmounts();
  const [period, setPeriod] = useState<Period>("month");
  const [sheet, setSheet] = useState<WalletSheet | null>(null);
  const { phase, summary, accounts } = wallet;

  const money = ({ openTab }: HomeNav): MoneySlots => {
    const quiet = () => wallet.reload({ quiet: true });
    if (phase.kind === "loading") return { top: <MoneySkeleton /> };
    if (phase.kind === "off") return { notice: <WalletOff /> };
    if (phase.kind === "not_installed") return { notice: <WalletNotInstalled installing={wallet.installing} onInstall={() => void wallet.install()} /> };
    if (phase.kind === "error" || !summary) {
      return { notice: <WalletFailed message={phase.kind === "error" ? phase.message : ""} onRetry={() => void wallet.refresh()} />, refresh: quiet };
    }
    const sheets = (
      <WalletSheets
        sheet={sheet}
        onSheet={setSheet}
        accounts={accounts}
        onChanged={() => void wallet.reload()}
      />
    );
    if (accounts.length === 0) return { notice: <NoAccounts onOpen={() => setSheet("open")} />, sheets, refresh: quiet };
    return {
      header: <PeriodSelect period={period} onPeriod={setPeriod} />,
      top: (
        <MoneyCards
          summary={summary}
          activity={wallet.activity}
          period={period}
          hidden={hidden}
          onToggleHidden={toggleHidden}
          onPeriod={setPeriod}
          onReceive={() => setSheet("receive")}
          onSend={() => setSheet("send")}
          onRequest={() => setSheet("request")}
        />
      ),
      recent: <RecentMovements recent={wallet.recent.slice(0, 5)} hidden={hidden} onSeeAll={() => openTab("transactions")} index={6} />,
      transactions: <TransactionsPanel accounts={accounts.filter((account) => account.status !== "closed")} hidden={hidden} />,
      sheets,
      refresh: quiet,
    };
  };

  const Home = design === "v2" ? PersonHomeV2 : PersonHome;
  return <Home home={home} money={money} />;
}

/** The wallet's loading shape, card for card, so nothing jumps when it arrives. */
function MoneySkeleton() {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4" role="status" aria-label={t("base.message.loading")}>
      <Skeleton variant="card" className="h-72 md:col-span-2 xl:row-span-2" />
      <Skeleton variant="card" className="h-36" />
      <Skeleton variant="card" className="h-36" />
      <Skeleton variant="card" className="h-36" />
      <Skeleton variant="card" className="h-36" />
    </div>
  );
}

/** One line about the wallet, in a card: what is the matter, and the one thing to do about it if there is one. */
function Notice({ icon, title, body, action, tone = "muted" }: { icon: ReactNode; title: string; body: string; action?: ReactNode; tone?: "muted" | "accent" }) {
  const anim = appear(0);
  return (
    <Card padding="md" className={cn("flex flex-wrap items-center gap-3", anim.className)} style={anim.style} role="status">
      <IconChip tone={tone}>{icon}</IconChip>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-sm text-muted">{body}</p>
      </div>
      {action}
    </Card>
  );
}

function WalletOff() {
  const { t } = useI18n();
  return <Notice icon={<Landmark />} title={t("bank.state.off_title")} body={t("bank.state.off_body")} />;
}

function WalletNotInstalled({ installing, onInstall }: { installing: boolean; onInstall: () => void }) {
  const { t } = useI18n();
  return (
    <Notice
      tone="accent"
      icon={<WalletCards />}
      title={t("bank.state.not_installed_title")}
      body={t("bank.state.not_installed_body")}
      action={
        <Button variant="primary" size="sm" loading={installing} onClick={onInstall} className="motion-press">
          {t("bank.action.turn_on")}
        </Button>
      }
    />
  );
}

function WalletFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <Notice
      icon={<CircleAlert />}
      title={t("bank.wallet.title")}
      body={message || t("base.message.error")}
      action={
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("base.action.retry")}
        </Button>
      }
    />
  );
}

function NoAccounts({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n();
  return (
    <Notice
      tone="accent"
      icon={<WalletCards />}
      title={t("bank.state.no_accounts_title")}
      body={t("bank.state.no_accounts_body")}
      action={
        <Button variant="primary" size="sm" leadingIcon={<Plus aria-hidden />} onClick={onOpen} className="motion-press">
          {t("bank.action.open_account")}
        </Button>
      }
    />
  );
}
