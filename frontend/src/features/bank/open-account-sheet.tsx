"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect, useState } from "react";
import { Alert, Button, Input, Skeleton, cn } from "@gerege-systems/ui";
import { Check } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { describeError } from "@/shared/api/error";
import { bankApi, type WalletAccount, type WalletProduct } from "@/features/bank/api";
import { StackedSheet, appear } from "@/shared/motion";

/**
 * Opening an account: which product, under whose name, and what to call it.
 *
 * The holder's name starts as the name on the person's profile and stays
 * theirs to correct — it is what a payer sees, masked, when they look the
 * number up. The products are only the ones a person may open for themselves;
 * the server filters out company and temporary ones.
 */
export function OpenAccountSheet({
  open,
  onOpenChange,
  defaultHolder,
  onOpened,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultHolder: string;
  onOpened: (account: WalletAccount) => void;
}) {
  const { t } = useI18n();
  const [products, setProducts] = useState<WalletProduct[] | null>(null);
  const [productsError, setProductsError] = useState("");
  const [product, setProduct] = useState("");
  const [holder, setHolder] = useState(defaultHolder);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || products) return;
    let alive = true;
    bankApi
      .walletProducts()
      .then((result) => {
        if (!alive) return;
        setProducts(result.products || []);
        setProduct((current) => current || result.products?.[0]?.code || "");
      })
      .catch((err) => alive && setProductsError(describeError(err, t)));
    return () => {
      alive = false;
    };
  }, [open, products, t]);

  useEffect(() => {
    if (open) setHolder((current) => current || defaultHolder);
  }, [open, defaultHolder]);

  async function submit() {
    setSaving(true);
    setError("");
    try {
      const account = await bankApi.openWalletAccount({
        holder_name: holder.trim(),
        name: name.trim() || undefined,
        product_code: product || undefined,
      });
      onOpened(account);
      onOpenChange(false);
      setName("");
    } catch (err) {
      setError(describeError(err, t, t("bank.open.failed")));
    } finally {
      setSaving(false);
    }
  }

  const valid = holder.trim().length > 0 && holder.trim().length <= 100;

  return (
    <StackedSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("bank.open.title")}
      description={t("bank.open.subtitle")}
      footer={
        <Button variant="primary" className="w-full" loading={saving} disabled={!valid} onClick={() => void submit()}>
          {t("bank.action.open_account")}
        </Button>
      }
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium text-foreground">{t("bank.open.product")}</legend>
        {productsError ? <Alert variant="danger">{productsError}</Alert> : null}
        {!products && !productsError ? <Skeleton className="h-16 w-full" /> : null}
        {products?.length === 0 ? <p className="text-sm text-muted">{t("bank.open.default_product")}</p> : null}
        {products?.map((candidate, i) => {
          const chosen = candidate.code === product;
          const anim = appear(i);
          return (
            <label
              key={candidate.code}
              className={cn(
                "motion-press flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
                chosen ? "border-accent bg-accent-soft" : "border-line hover:bg-surface-hover",
                anim.className,
              )}
              style={anim.style}
            >
              <input
                type="radio"
                name="wallet-product"
                value={candidate.code}
                checked={chosen}
                onChange={() => setProduct(candidate.code)}
                className="sr-only"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">{candidate.name}</span>
                <span className="block text-xs text-muted">{t(`bank.category.${candidate.category}`)}</span>
              </span>
              <span
                aria-hidden
                className={cn(
                  "grid size-5 place-items-center rounded-full border",
                  chosen ? "border-accent bg-accent text-on-accent" : "border-line",
                )}
              >
                {chosen ? <Check className="size-3" /> : null}
              </span>
            </label>
          );
        })}
      </fieldset>
      <Input
        label={t("bank.open.holder")}
        helperText={t("bank.open.holder_hint")}
        maxLength={100}
        value={holder}
        onChange={(event) => setHolder(event.target.value)}
      />
      <Input
        label={t("bank.open.name")}
        helperText={t("bank.open.name_hint")}
        maxLength={60}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      {error ? (
        <Alert variant="danger" live>
          {error}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}
