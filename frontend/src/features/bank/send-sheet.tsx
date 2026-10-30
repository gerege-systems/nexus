"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Input, Select, SelectContent, SelectItem, SelectTrigger } from "@gerege-systems/ui";
import { CheckCircle2, UserCheck } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { bankApi, type ResolvedAccount, type Transfer, type WalletAccount } from "@/features/bank/api";
import { StackedSheet } from "@/shared/motion";
import { groupIban, looksLikeRecipient, money, newIdempotencyKey, normaliseRecipient } from "./format";

/**
 * Sending money, in two layers.
 *
 * The form: which account it leaves, who it goes to — looked up first, so the
 * person sees the (masked) name the number belongs to before anything moves —
 * how much, and what for. Then a confirmation stacked on top of the form, and
 * on it the receipt.
 *
 * The Idempotency-Key is the part that matters. It is made once, the first
 * time this attempt is sent, and sent again unchanged by every retry of it: a
 * connection that drops after the ledger posted the transfer comes back as a
 * replay of that transfer, not as a second one. Changing anything the
 * transfer is made of — the account, the recipient, the amount, the note — is
 * a different transfer, and gets a new key the next time it is sent.
 */
export function SendSheet({
  open,
  onOpenChange,
  accounts,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: WalletAccount[];
  onSent: () => void;
}) {
  const { t } = useI18n();
  const spendable = accounts.filter((account) => account.status === "active");
  const [fromId, setFromId] = useState("");
  const [recipient, setRecipient] = useState("");
  const [resolved, setResolved] = useState<ResolvedAccount | null>(null);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState("");
  const [amountText, setAmountText] = useState("");
  const [description, setDescription] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [receipt, setReceipt] = useState<Transfer | null>(null);
  const attemptKey = useRef<string | null>(null);

  const from = spendable.find((account) => account.id === fromId) ?? spendable[0];
  const amount = Number(amountText || "0");
  const tooMuch = !!from && amount > (from.balances?.available ?? from.balance);

  // Anything the transfer is made of changed: the next send is a new attempt.
  useEffect(() => {
    attemptKey.current = null;
  }, [from?.id, recipient, amountText, description]);

  function reset() {
    setFromId("");
    setRecipient("");
    setResolved(null);
    setResolveError("");
    setAmountText("");
    setDescription("");
    setConfirming(false);
    setSendError("");
    setReceipt(null);
    attemptKey.current = null;
  }

  function close() {
    onOpenChange(false);
    // After the sheet has gone, so the form does not visibly empty as it slides out.
    window.setTimeout(reset, 300);
  }

  async function resolve() {
    const to = normaliseRecipient(recipient);
    if (!looksLikeRecipient(to)) {
      setResolveError(t("bank.send.recipient_invalid"));
      return;
    }
    setResolving(true);
    setResolveError("");
    try {
      setResolved(await bankApi.resolveRecipient(to));
    } catch (err) {
      setResolved(null);
      setResolveError((err as { status?: number }).status === 404 ? t("bank.send.recipient_not_found") : describeError(err, t));
    } finally {
      setResolving(false);
    }
  }

  async function send() {
    if (!from || !resolved) return;
    attemptKey.current ??= newIdempotencyKey();
    setSending(true);
    setSendError("");
    try {
      const transfer = await bankApi.transfer(
        { from_account_id: from.id, to: normaliseRecipient(recipient), amount, description: description.trim() || undefined },
        attemptKey.current,
      );
      setReceipt(transfer);
      onSent();
    } catch (err) {
      // The key stays: "try again" is this same attempt, and if the first one
      // did reach the ledger the retry is answered with its receipt.
      setSendError(describeError(err, t, t("bank.send.failed")));
    } finally {
      setSending(false);
    }
  }

  const canContinue = !!from && !!resolved && amount > 0 && !tooMuch;

  return (
    <>
      <StackedSheet
        open={open}
        onOpenChange={(next) => (next ? onOpenChange(true) : close())}
        title={t("bank.send.title")}
        description={t("bank.send.subtitle")}
        footer={
          <Button variant="primary" className="w-full" disabled={!canContinue} onClick={() => setConfirming(true)}>
            {t("bank.action.continue")}
          </Button>
        }
      >
        {spendable.length === 0 ? (
          <Alert variant="warning">{t("bank.send.no_account")}</Alert>
        ) : (
          <>
            {spendable.length > 1 ? (
              <div className="space-y-1.5">
                <span className="text-sm font-medium text-foreground" id="send-from">
                  {t("bank.send.from")}
                </span>
                <Select value={from?.id} onValueChange={setFromId}>
                  <SelectTrigger aria-labelledby="send-from" />
                  <SelectContent>
                    {spendable.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.name} · {money(account.balances?.available ?? account.balance)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : from ? (
              <p className="text-sm text-muted">
                {t("bank.send.from_one", { name: from.name, amount: money(from.balances?.available ?? from.balance) })}
              </p>
            ) : null}

            <form
              className="flex items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void resolve();
              }}
            >
              <div className="flex-1">
                <Input
                  label={t("bank.send.recipient")}
                  aria-describedby="send-recipient-hint"
                  tone={resolveError ? "error" : "default"}
                  value={recipient}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => {
                    setRecipient(event.target.value);
                    setResolved(null);
                    setResolveError("");
                  }}
                />
              </div>
              <Button type="submit" variant="outline" loading={resolving} disabled={!recipient.trim()}>
                {t("bank.send.check")}
              </Button>
            </form>
            {/* Under the row rather than inside the field, so the button stays level with the input. */}
            <p
              id="send-recipient-hint"
              role={resolveError ? "alert" : undefined}
              className={resolveError ? "-mt-2 text-xs text-danger" : "-mt-2 text-xs text-muted"}
            >
              {resolveError || t("bank.send.recipient_hint")}
            </p>

            {resolved ? (
              <div
                className="motion-appear flex items-center gap-3 rounded-lg border border-success-border bg-success-soft p-3"
                role="status"
              >
                <UserCheck className="size-5 shrink-0 text-success" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{resolved.holder_name}</p>
                  <p className="truncate font-mono text-xs text-muted">{groupIban(resolved.iban)}</p>
                </div>
              </div>
            ) : null}

            <Input
              label={t("bank.send.amount")}
              inputMode="numeric"
              autoComplete="off"
              suffix="₮"
              value={amountText}
              error={tooMuch ? t("bank.send.too_much") : undefined}
              onChange={(event) => setAmountText(event.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 15))}
            />
            <Input
              label={t("bank.send.description")}
              maxLength={140}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </>
        )}
      </StackedSheet>

      <StackedSheet
        open={open && confirming}
        onOpenChange={(next) => {
          if (next) return;
          // Done after a receipt closes everything; before one, it is "go back and change something".
          if (receipt) close();
          else setConfirming(false);
        }}
        title={receipt ? t("bank.send.done_title") : t("bank.send.confirm_title")}
        footer={
          receipt ? (
            <Button variant="primary" className="w-full" onClick={close}>
              {t("bank.action.done")}
            </Button>
          ) : (
            <div className="flex w-full gap-2">
              <Button variant="outline" className="flex-1" disabled={sending} onClick={() => setConfirming(false)}>
                {t("bank.action.back")}
              </Button>
              <Button variant="primary" className="flex-1" loading={sending} onClick={() => void send()}>
                {sendError ? t("bank.action.retry") : t("bank.action.send_now")}
              </Button>
            </div>
          )
        }
      >
        {receipt ? (
          <div className="space-y-4">
            <div className="motion-appear flex flex-col items-center gap-2 py-4 text-center">
              <CheckCircle2 className="size-12 text-success" aria-hidden />
              <p className="tabular text-3xl font-semibold text-foreground">{money(receipt.amount)}</p>
              <p className="text-sm text-muted">{t("bank.send.sent_to", { name: receipt.to.name || resolved?.holder_name || "" })}</p>
            </div>
            <Summary
              rows={[
                [t("bank.send.to"), groupIban(receipt.to.iban)],
                [t("bank.send.fee"), money(receipt.fee)],
                [t("bank.send.balance_after"), money(receipt.balance_after)],
                [t("bank.send.reference"), receipt.reference],
                [t("bank.send.when"), formatMoment(receipt.created_at)],
              ]}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-1 py-2 text-center">
              <p className="tabular text-3xl font-semibold text-foreground">{money(amount)}</p>
              <p className="text-sm text-muted">{t("bank.send.sending_to", { name: resolved?.holder_name || "" })}</p>
            </div>
            <Summary
              rows={[
                [t("bank.send.from"), from ? `${from.name} · ${from.account_number}` : ""],
                [t("bank.send.to"), resolved ? groupIban(resolved.iban) : ""],
                ...(description.trim() ? [[t("bank.send.description"), description.trim()] as [string, string]] : []),
              ]}
            />
            <p className="text-xs text-muted">{t("bank.send.fee_hint")}</p>
            {sendError ? (
              <Alert variant="danger" live>
                {sendError}
              </Alert>
            ) : null}
          </div>
        )}
      </StackedSheet>
    </>
  );
}

function Summary({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="divide-y divide-line rounded-lg border border-line text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-start justify-between gap-4 px-3 py-2">
          <dt className="text-muted">{label}</dt>
          <dd className="break-all text-end font-medium text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
