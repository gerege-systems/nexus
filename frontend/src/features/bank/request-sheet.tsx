"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { Alert, Button, Input, Select, SelectContent, SelectItem, SelectTrigger, Textarea, toast } from "@gerege-systems/ui";
import { Share2 } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import type { WalletAccount } from "@/features/bank/api";
import { StackedSheet } from "@/shared/motion";
import { groupIban, money } from "./format";

/**
 * Asking somebody for money.
 *
 * The wallet's routes have no payment request of their own (core-server has
 * one; this module does not expose it yet), so this does the honest thing a
 * person would do by hand: it writes the message — how much, to whom, which
 * IBAN, what for — and hands it to the share sheet or the clipboard. When the
 * module grows a request route, this is the screen that calls it.
 */
export function RequestSheet({
  open,
  onOpenChange,
  accounts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: WalletAccount[];
}) {
  const { t } = useI18n();
  const receiving = accounts.filter((account) => account.status !== "closed");
  const [accountId, setAccountId] = useState("");
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const account = receiving.find((candidate) => candidate.id === accountId) ?? receiving[0];
  const amount = Number(amountText || "0");

  const message = account
    ? [
        t("bank.request.message", { amount: money(amount), name: account.holder_name }),
        `IBAN: ${groupIban(account.iban)}`,
        note.trim() ? t("bank.request.message_note", { note: note.trim() }) : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  async function share() {
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ text: message });
        return;
      }
      await navigator.clipboard.writeText(message);
      toast({ variant: "success", title: t("bank.message.copied") });
    } catch (err) {
      // Dismissing the share sheet is a choice, not a failure.
      if ((err as { name?: string }).name === "AbortError") return;
      toast({ variant: "danger", title: t("bank.message.copy_failed") });
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("bank.request.title")}
      description={t("bank.request.subtitle")}
      footer={
        <Button
          variant="primary"
          className="w-full"
          leadingIcon={<Share2 aria-hidden />}
          disabled={!account || amount <= 0}
          onClick={() => void share()}
        >
          {t("bank.request.share")}
        </Button>
      }
    >
      {!account ? (
        <Alert variant="warning">{t("bank.receive.no_account")}</Alert>
      ) : (
        <>
          {receiving.length > 1 ? (
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-foreground" id="request-to">
                {t("bank.request.into")}
              </span>
              <Select value={account.id} onValueChange={setAccountId}>
                <SelectTrigger aria-labelledby="request-to" />
                <SelectContent>
                  {receiving.map((candidate) => (
                    <SelectItem key={candidate.id} value={candidate.id}>
                      {candidate.name} · {candidate.account_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <Input
            label={t("bank.send.amount")}
            inputMode="numeric"
            autoComplete="off"
            suffix="₮"
            value={amountText}
            onChange={(event) => setAmountText(event.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 15))}
          />
          <Textarea label={t("bank.request.note")} maxLength={140} value={note} onChange={(event) => setNote(event.target.value)} />
          {amount > 0 ? (
            <figure className="motion-appear rounded-lg border border-line bg-surface-2 p-3">
              <figcaption className="mb-1 text-xs font-medium text-muted">{t("bank.request.preview")}</figcaption>
              <p className="whitespace-pre-line text-sm text-foreground">{message}</p>
            </figure>
          ) : null}
        </>
      )}
    </StackedSheet>
  );
}
