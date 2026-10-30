"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useI18n } from "@/shared/i18n";
import { describeError, errorStatus } from "@/shared/api/error";
import { api } from "@/shared/api";
import { bankApi, type WalletAccount, type WalletSummary, type WalletTransaction } from "@/features/bank/api";
import { dailyActivity } from "./format";

/** The catalogue slug the wallet is installed under, for the person's own install. */
export const WALLET_SLUG = "bank";

// Whether amounts are hidden is a per-browser preference, like the shell's own.
const HIDDEN_KEY = "gerege_wallet_hidden";

export type WalletPhase =
  | { kind: "loading" }
  | { kind: "ready" }
  // 503: the module answers but has no ledger (CORE_URL unset), or an operator
  // switched the app off. Either way there is nothing this person did wrong.
  | { kind: "off" }
  // 403 from the person gate: the app is not installed for this person.
  | { kind: "not_installed" }
  | { kind: "error"; message: string };

/**
 * The person's wallet, read: the summary, the accounts, and the latest page of
 * the first open account's movements (the balance card's bars and the recent
 * rows). The wallet screen and the person's home both hold it this way, so
 * they cannot disagree about what 503 or 403 means.
 *
 * `reload({ quiet: true })` is the background refresh — the home's live
 * update. A failure there keeps what is on screen instead of turning a
 * dashboard that loaded into an error: a dropped poll is not news.
 */
export function useWallet() {
  const { t } = useI18n();
  const [phase, setPhase] = useState<WalletPhase>({ kind: "loading" });
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [accounts, setAccounts] = useState<WalletAccount[]>([]);
  const [recent, setRecent] = useState<WalletTransaction[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [installing, setInstalling] = useState(false);

  const reload = useCallback(
    async ({ quiet = false }: { quiet?: boolean } = {}) => {
      try {
        const [nextSummary, list] = await Promise.all([bankApi.walletSummary(), bankApi.walletAccounts()]);
        setSummary(nextSummary);
        setAccounts(list.accounts || []);
        setPhase({ kind: "ready" });
        // The overview's bars and recent rows come from the first account's
        // latest page. A failure here leaves them empty rather than failing the
        // dashboard: the balance and the month are already on screen.
        const first = (list.accounts || []).find((account) => account.status !== "closed");
        if (first) {
          bankApi
            .walletTransactions(first.id, { limit: 50 })
            .then((page) => setRecent(page.data))
            .catch(() => setRecent([]));
        } else {
          setRecent([]);
        }
      } catch (err) {
        if (quiet) return;
        const status = errorStatus(err);
        if (status === 503) setPhase({ kind: "off" });
        else if (status === 403) setPhase({ kind: "not_installed" });
        else setPhase({ kind: "error", message: describeError(err, t) });
      }
    },
    [t],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  const install = useCallback(async () => {
    setInstalling(true);
    try {
      await api.installPersonApp(WALLET_SLUG);
      setPhase({ kind: "loading" });
      await reload();
    } catch (err) {
      setPhase({ kind: "error", message: describeError(err, t) });
    } finally {
      setInstalling(false);
    }
  }, [reload, t]);

  const activity = useMemo(() => dailyActivity(recent), [recent]);

  return { phase, summary, accounts, recent, activity, refreshing, installing, reload, refresh, install };
}

/** Whether amounts are hidden, remembered per browser; storage that is blocked only forgets it. */
export function useHiddenAmounts(): [boolean, () => void] {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(HIDDEN_KEY) === "true");
    } catch {
      /* storage blocked: amounts shown */
    }
  }, []);

  const toggle = useCallback(
    () =>
      setHidden((current) => {
        try {
          window.localStorage.setItem(HIDDEN_KEY, String(!current));
        } catch {
          /* storage blocked: the choice lasts this visit */
        }
        return !current;
      }),
    [],
  );

  return [hidden, toggle];
}
