"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatMoment } from "@/shared/datetime";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@gerege-systems/ui";
import { Landmark, Pencil, Plus, Send, Users } from "lucide-react";
import type { DictionaryKey } from "@/shared/i18n";
import { useI18n } from "@/shared/i18n";
import type { DevApp } from "@/features/miniapp/api/miniapp";
import {
  DISPLAY_NAME_MAX,
  LEGAL_NAME_MAX,
  REG_NO_MAX,
  isAccountNumber,
  miniappTerminalsApi,
  subMerchantBody,
  validateSubMerchant,
  type PayoutLink,
  type PayoutLinkStatus,
  type SubMerchant,
  type SubMerchantValues,
} from "@/features/miniapp/api/miniapp-terminals";
import { StackedSheet, appear } from "@/shared/motion";
import { IconChip, appearing } from "../parts";
import { ConfirmSheet } from "../sheets";
import { issuesByField, issuesOf } from "../form";
import { Moment } from "../payments/parts";
import { RegistryState, describeRegistryError } from "./terminals-tab";

const STATUS_TONE = { active: "success", disabled: "neutral" } as const;

export const LINK_TONE: Record<PayoutLinkStatus, "success" | "warning" | "danger" | "neutral" | "info"> = {
  pending: "warning",
  approved: "success",
  declined: "danger",
  canceled: "neutral",
  superseded: "neutral",
  expired: "neutral",
};

/** How many sub-merchants without a payout have their latest request looked up for the list («хүлээгдэж буй»). */
const LOOKUPS = 25;

/**
 * What a sub-merchant's payout reads as in the list: the approved account, a
 * request waiting on the holder, or nothing yet.
 */
export function payoutState(
  sub: Pick<SubMerchant, "payouts_configured" | "payout_account">,
  latest?: PayoutLink | null,
): "approved" | "pending" | "none" {
  if (sub.payouts_configured) return "approved";
  return latest?.status === "pending" ? "pending" : "none";
}

/** The terms in the reader's language; the module carries both. */
export function termsText(link: Pick<PayoutLink, "terms">, locale: string): string {
  return (locale === "mn" ? link.terms.mn : link.terms.en) || link.terms.en || link.terms.mn || "";
}

/**
 * A platform's owners (docs/developer-platform.md §4.1 «Дэд худалдагч»,
 * merchant-payments §2): every business whose payments the app takes, with
 * its own code (the platform's id for it — the natural idempotency key), its
 * names, and where its settled money goes.
 *
 * The payout is never set here. The console asks the account's holder — the
 * person whose wallet it is, or every admin of the organisation that owns it
 * — and they answer in Gerege App with Face ID; only an approved link becomes
 * the payout. What approving means (`terms`) is shown here exactly as the
 * holder sees it, so the platform knows what it is asking.
 */
export function SubMerchantsTab({ app, manage }: { app: DevApp; manage: boolean }) {
  const { t } = useI18n();
  const [subs, setSubs] = useState<SubMerchant[] | null>(null);
  const [latest, setLatest] = useState<Record<string, PayoutLink | null>>({});
  const [error, setError] = useState<unknown>(null);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<SubMerchant | "new" | null>(null);
  const [disabling, setDisabling] = useState<SubMerchant | null>(null);
  const [linking, setLinking] = useState<SubMerchant | null>(null);
  const [history, setHistory] = useState<SubMerchant | null>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    try {
      const page = await miniappTerminalsApi.subMerchants(app.id);
      if (id !== request.current) return;
      const list = page.data || [];
      setSubs(list);
      setError(null);
      // The list has no "pending": a request waiting on its holder is the
      // latest link's. Asked for the first few without a payout, best effort.
      const unlinked = list.filter((sub) => !sub.payouts_configured && sub.status === "active").slice(0, LOOKUPS);
      const answers = await Promise.all(
        unlinked.map((sub) =>
          miniappTerminalsApi.payoutLinks(app.id, sub.id).then(
            (links) => [sub.id, links.data?.[0] ?? null] as const,
            () => [sub.id, null] as const,
          ),
        ),
      );
      if (id === request.current) setLatest(Object.fromEntries(answers));
    } catch (err) {
      if (id === request.current) setError(err);
    }
  }, [app.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const needle = text.trim().toLowerCase();
    if (!subs || !needle) return subs ?? [];
    return subs.filter((sub) => [sub.code, sub.display_name, sub.legal_name, sub.reg_no].some((v) => v.toLowerCase().includes(needle)));
  }, [subs, text]);

  function replace(updated: SubMerchant) {
    setSubs((current) => {
      const list = current || [];
      return list.some((sub) => sub.id === updated.id) ? list.map((sub) => (sub.id === updated.id ? updated : sub)) : [...list, updated];
    });
  }

  async function setStatus(sub: SubMerchant, status: SubMerchant["status"]) {
    const updated = await miniappTerminalsApi.updateSubMerchant(app.id, sub.id, { status });
    replace(updated);
    toast({ variant: "success", title: status === "active" ? t("miniapp.subs.enabled") : t("miniapp.subs.disabled_done") });
  }

  async function enable(sub: SubMerchant) {
    try {
      await setStatus(sub, "active");
    } catch (err) {
      toast({ variant: "danger", title: describeRegistryError(err, t) });
    }
  }

  if (error && !subs) return <RegistryState error={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-4")}>
        <div className="flex flex-wrap items-start gap-3">
          <IconChip tone="accent">
            <Users />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.subs.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.subs.subtitle")}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {manage ? (
            <Button variant="primary" leadingIcon={<Plus aria-hidden />} disabled={!subs} onClick={() => setEditing("new")}>
              {t("miniapp.subs.add")}
            </Button>
          ) : (
            <p className="text-xs text-muted">{t("miniapp.subs.read_only")}</p>
          )}
        </div>
      </Card>

      <Card padding="none" {...appearing(1)}>
        {subs && subs.length > 0 ? (
          <div className="flex flex-wrap items-end gap-3 border-b border-line p-4">
            <Input
              label={t("miniapp.subs.search")}
              size="sm"
              className="w-full max-w-xs"
              value={text}
              placeholder={t("miniapp.subs.search_placeholder")}
              onChange={(event) => setText(event.target.value)}
            />
            <p className="tabular ms-auto text-xs text-muted">{t("miniapp.subs.count", { count: subs.length })}</p>
          </div>
        ) : null}
        {!subs ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : subs.length === 0 ? (
          <EmptyState
            className="py-12"
            icon={<Users />}
            title={t("miniapp.subs.empty")}
            description={t("miniapp.subs.empty_body")}
            action={
              manage ? (
                <Button variant="outline" size="sm" leadingIcon={<Plus aria-hidden />} onClick={() => setEditing("new")}>
                  {t("miniapp.subs.add")}
                </Button>
              ) : undefined
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState className="py-12" icon={<Users />} title={t("miniapp.subs.empty_filtered")} />
        ) : (
          <Table containerClassName="rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead>{t("miniapp.subs.col.owner")}</TableHead>
                <TableHead>{t("miniapp.subs.col.reg_no")}</TableHead>
                <TableHead>{t("miniapp.subs.col.status")}</TableHead>
                <TableHead>{t("miniapp.subs.col.payout")}</TableHead>
                <TableHead align="right">{t("miniapp.subs.col.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((sub, i) => {
                const anim = appear(i % 20);
                const payout = payoutState(sub, latest[sub.id]);
                return (
                  <TableRow key={sub.id} className={anim.className} style={anim.style}>
                    <TableCell>
                      <span className="block max-w-56 truncate text-sm font-medium text-foreground">{sub.display_name}</span>
                      <span className="block max-w-56 truncate font-mono text-[11px] text-muted">{sub.code}</span>
                      {sub.legal_name ? <span className="block max-w-56 truncate text-xs text-muted">{sub.legal_name}</span> : null}
                    </TableCell>
                    <TableCell className="tabular text-sm">{sub.reg_no || <span className="text-muted">—</span>}</TableCell>
                    <TableCell>
                      <Badge variant="subtle" tone={STATUS_TONE[sub.status] ?? "neutral"} dot>
                        {t(`miniapp.registry.status.${sub.status}`)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {payout === "approved" ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Badge variant="subtle" tone="success">
                            {t("miniapp.subs.payout.approved")}
                          </Badge>
                          <code className="font-mono text-xs">{sub.payout_account}</code>
                        </span>
                      ) : payout === "pending" ? (
                        <Badge variant="subtle" tone="warning">
                          {t("miniapp.subs.payout.pending")}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted">{t("miniapp.subs.payout.none")}</span>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <span className="inline-flex flex-wrap justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setHistory(sub)}
                          aria-label={t("miniapp.subs.history_for", { name: sub.display_name })}
                        >
                          {t("miniapp.subs.history")}
                        </Button>
                        {manage && sub.status === "active" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            leadingIcon={<Landmark aria-hidden />}
                            onClick={() => setLinking(sub)}
                            aria-label={t("miniapp.subs.link_for", { name: sub.display_name })}
                          >
                            {t("miniapp.subs.link")}
                          </Button>
                        ) : null}
                        {manage ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            leadingIcon={<Pencil aria-hidden />}
                            onClick={() => setEditing(sub)}
                            aria-label={t("miniapp.subs.edit_for", { name: sub.display_name })}
                          >
                            {t("miniapp.subs.edit")}
                          </Button>
                        ) : null}
                        {manage ? (
                          sub.status === "active" ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDisabling(sub)}
                              aria-label={t("miniapp.subs.disable_for", { name: sub.display_name })}
                            >
                              {t("miniapp.subs.disable")}
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void enable(sub)}
                              aria-label={t("miniapp.subs.enable_for", { name: sub.display_name })}
                            >
                              {t("miniapp.subs.enable")}
                            </Button>
                          )
                        ) : null}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <SubMerchantSheet
        app={app}
        sub={editing === "new" ? null : editing}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        onSaved={(sub, created) => {
          replace(sub);
          toast({ variant: "success", title: created ? t("miniapp.subs.created") : t("miniapp.subs.saved") });
        }}
      />
      <ConfirmSheet
        open={!!disabling}
        onOpenChange={(open) => !open && setDisabling(null)}
        title={t("miniapp.subs.disable_title")}
        description={t("miniapp.subs.disable_body")}
        confirmLabel={t("miniapp.subs.disable")}
        destructive
        onConfirm={async () => {
          if (disabling) await setStatus(disabling, "disabled");
        }}
      >
        {disabling ? (
          <p className="rounded-lg border border-line bg-surface-2 p-3 text-sm">
            <span className="font-medium text-foreground">{disabling.display_name}</span> ·{" "}
            <code className="font-mono text-xs">{disabling.code}</code>
          </p>
        ) : null}
      </ConfirmSheet>
      <PayoutLinkSheet
        app={app}
        sub={linking}
        onClose={() => setLinking(null)}
        onAsked={(link) => setLatest((current) => ({ ...current, [link.sub_merchant]: link }))}
      />
      <HistorySheet app={app} sub={history} onClose={() => setHistory(null)} />
    </div>
  );
}

// ------------------------------------------------------------ one owner

function valuesOf(sub: SubMerchant | null): SubMerchantValues {
  return { code: sub?.code ?? "", display_name: sub?.display_name ?? "", legal_name: sub?.legal_name ?? "", reg_no: sub?.reg_no ?? "" };
}

const FIELD_ERROR: Record<string, DictionaryKey> = {
  required: "miniapp.registry.error_required",
  too_long: "miniapp.registry.error_too_long",
  invalid: "miniapp.subs.error_code",
};
const FIELD_MAX: Record<string, number> = { display_name: DISPLAY_NAME_MAX, legal_name: LEGAL_NAME_MAX, reg_no: REG_NO_MAX, code: 40 };

function SubMerchantSheet({
  app,
  sub,
  open,
  onOpenChange,
  onSaved,
}: {
  app: DevApp;
  sub: SubMerchant | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (sub: SubMerchant, created: boolean) => void;
}) {
  const { t } = useI18n();
  const [values, setValues] = useState<SubMerchantValues>(() => valuesOf(sub));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValues(valuesOf(sub));
    setErrors({});
    setFailure("");
  }, [open, sub]);

  const set = (field: keyof SubMerchantValues, value: string) => setValues((current) => ({ ...current, [field]: value }));

  async function save() {
    const local = validateSubMerchant(values, !sub);
    const shown: Record<string, string> = {};
    for (const [field, kind] of Object.entries(local)) shown[field] = t(FIELD_ERROR[kind], { max: FIELD_MAX[field] ?? 0 });
    setErrors(shown);
    if (Object.keys(shown).length > 0) return;
    setSaving(true);
    setFailure("");
    try {
      if (sub) {
        const patch = subMerchantBody(values, sub);
        const saved = Object.keys(patch).length ? await miniappTerminalsApi.updateSubMerchant(app.id, sub.id, patch) : sub;
        onOpenChange(false);
        onSaved(saved, false);
      } else {
        const created = await miniappTerminalsApi.createSubMerchant(app.id, subMerchantBody(values));
        onOpenChange(false);
        onSaved(created, true);
      }
    } catch (err) {
      const byField = issuesByField(issuesOf(err));
      setErrors({ code: byField.code, display_name: byField.display_name, legal_name: byField.legal_name, reg_no: byField.reg_no });
      setFailure(describeRegistryError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={onOpenChange}
      title={sub ? t("miniapp.subs.edit_title") : t("miniapp.subs.add_title")}
      description={sub ? sub.code : t("miniapp.subs.add_subtitle")}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={() => onOpenChange(false)}>
            {t("base.action.cancel")}
          </Button>
          <Button variant="primary" className="flex-1" loading={saving} onClick={() => void save()}>
            {sub ? t("miniapp.subs.save") : t("miniapp.subs.add")}
          </Button>
        </div>
      }
    >
      <Input
        label={t("miniapp.subs.field.code")}
        className="[&_input]:font-mono"
        maxLength={40}
        autoComplete="off"
        value={values.code}
        disabled={!!sub}
        placeholder="owner-17"
        error={errors.code || undefined}
        helperText={sub ? t("miniapp.subs.field.code_fixed") : t("miniapp.subs.field.code_hint")}
        onChange={(event) => set("code", event.target.value)}
      />
      <Input
        label={t("miniapp.subs.field.display_name")}
        maxLength={DISPLAY_NAME_MAX}
        value={values.display_name}
        error={errors.display_name || undefined}
        helperText={t("miniapp.subs.field.display_name_hint")}
        onChange={(event) => set("display_name", event.target.value)}
      />
      <Input
        label={t("miniapp.subs.field.legal_name")}
        maxLength={LEGAL_NAME_MAX}
        value={values.legal_name}
        error={errors.legal_name || undefined}
        onChange={(event) => set("legal_name", event.target.value)}
      />
      <Input
        label={t("miniapp.subs.field.reg_no")}
        maxLength={REG_NO_MAX}
        className="[&_input]:tabular"
        value={values.reg_no}
        error={errors.reg_no || undefined}
        onChange={(event) => set("reg_no", event.target.value)}
      />
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}

// --------------------------------------------------------- the payout link

/**
 * Asking an account's holder to take this owner's payouts. The holder hears
 * of it in Gerege App (the bell and a push, in the platform's words only) and
 * answers with Face ID; a request still waiting is replaced by this one. The
 * terms are the module's, shown before asking and again with the answer.
 */
function PayoutLinkSheet({
  app,
  sub,
  onClose,
  onAsked,
}: {
  app: DevApp;
  sub: SubMerchant | null;
  onClose: () => void;
  onAsked: (link: PayoutLink) => void;
}) {
  const { t, locale } = useI18n();
  const [account, setAccount] = useState("");
  const [error, setError] = useState("");
  const [failure, setFailure] = useState("");
  const [sending, setSending] = useState(false);
  const [asked, setAsked] = useState<PayoutLink | null>(null);
  const open = !!sub;

  useEffect(() => {
    if (!open) return;
    setAccount("");
    setError("");
    setFailure("");
    setAsked(null);
  }, [open]);

  async function send() {
    if (!sub) return;
    if (!isAccountNumber(account)) {
      setError(t("miniapp.subs.link_error_account"));
      return;
    }
    setError("");
    setSending(true);
    setFailure("");
    try {
      const link = await miniappTerminalsApi.requestPayoutLink(app.id, sub.id, account);
      setAsked(link);
      onAsked(link);
    } catch (err) {
      const byField = issuesByField(issuesOf(err));
      if (byField.account) setError(byField.account);
      setFailure(describeRegistryError(err, t));
    } finally {
      setSending(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={t("miniapp.subs.link_title", { name: sub?.display_name ?? "" })}
      description={t("miniapp.subs.link_subtitle")}
      footer={
        asked ? (
          <Button variant="primary" className="w-full" onClick={onClose}>
            {t("miniapp.subs.link_done")}
          </Button>
        ) : (
          <div className="flex w-full gap-2">
            <Button variant="outline" className="flex-1" disabled={sending} onClick={onClose}>
              {t("base.action.cancel")}
            </Button>
            <Button variant="primary" className="flex-1" loading={sending} leadingIcon={<Send aria-hidden />} onClick={() => void send()}>
              {t("miniapp.subs.link_send")}
            </Button>
          </div>
        )
      }
    >
      {asked ? (
        <>
          <Alert variant="success" live title={t("miniapp.subs.link_sent_title")}>
            {t("miniapp.subs.link_sent_body", { account: asked.account_masked })}
          </Alert>
          <dl className="divide-y divide-line rounded-lg border border-line text-sm">
            <LinkRow label={t("miniapp.subs.link_status")}>
              <Badge variant="subtle" tone={LINK_TONE[asked.status] ?? "neutral"}>
                {t(`miniapp.subs.link_state.${asked.status}`)}
              </Badge>
            </LinkRow>
            <LinkRow label={t("miniapp.subs.link_expires")}>
              <Moment at={asked.expires_at} />
            </LinkRow>
          </dl>
          <Terms text={termsText(asked, locale)} />
        </>
      ) : (
        <>
          <Input
            label={t("miniapp.subs.link_account")}
            className="[&_input]:font-mono"
            autoComplete="off"
            inputMode="text"
            value={account}
            placeholder="MN12 0098 0000 1234 5678"
            error={error || undefined}
            helperText={t("miniapp.subs.link_account_hint")}
            onChange={(event) => setAccount(event.target.value)}
          />
          <Alert variant="info">{t("miniapp.subs.link_how")}</Alert>
          {/* The module's own words come back with the answer (and in the history); until then, the same sentence from the dictionary. */}
          <Terms text={t("miniapp.subs.link_terms_default")} />
          {failure ? (
            <Alert variant="danger" live>
              {failure}
            </Alert>
          ) : null}
        </>
      )}
    </StackedSheet>
  );
}

function Terms({ text }: { text: string }) {
  const { t } = useI18n();
  return (
    <section className="space-y-1 rounded-lg border border-line bg-surface-2 p-3">
      <h3 className="text-xs font-medium text-muted">{t("miniapp.subs.link_terms")}</h3>
      <p className="text-sm text-foreground">{text}</p>
    </section>
  );
}

function LinkRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="text-end">{children}</dd>
    </div>
  );
}

/** Every request put to an owner's holders, newest first (the latest 50), each with what it asked them to agree to. */
function HistorySheet({ app, sub, onClose }: { app: DevApp; sub: SubMerchant | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const [links, setLinks] = useState<PayoutLink[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const sid = sub?.id;

  useEffect(() => {
    let alive = true;
    setLinks(null);
    setError(null);
    if (!sid) return;
    miniappTerminalsApi.payoutLinks(app.id, sid).then(
      (answer) => alive && setLinks(answer.data || []),
      (err) => alive && setError(err),
    );
    return () => {
      alive = false;
    };
  }, [app.id, sid]);

  return (
    <StackedSheet
      open={!!sub}
      onOpenChange={(next) => !next && onClose()}
      title={t("miniapp.subs.history_title", { name: sub?.display_name ?? "" })}
      description={sub?.code}
    >
      {sub?.payouts_configured ? (
        <Alert variant="success" title={t("miniapp.subs.payout.approved")}>
          {t("miniapp.subs.payout_since", {
            account: sub.payout_account ?? "",
            at: sub.payout_linked_at ? formatMoment(sub.payout_linked_at) : "—",
          })}
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="danger" live>
          {describeRegistryError(error, t)}
        </Alert>
      ) : !links ? (
        <Skeleton className="h-24 w-full" />
      ) : links.length === 0 ? (
        <p className="text-sm text-muted">{t("miniapp.subs.history_empty")}</p>
      ) : (
        <ul className="space-y-3">
          {links.map((link) => (
            <li key={link.id} className="space-y-2 rounded-lg border border-line p-3">
              <p className="flex flex-wrap items-center justify-between gap-2">
                <code className="font-mono text-sm text-foreground">{link.account_masked}</code>
                <Badge variant="subtle" tone={LINK_TONE[link.status] ?? "neutral"}>
                  {t(`miniapp.subs.link_state.${link.status}`)}
                </Badge>
              </p>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                <span>
                  {t("miniapp.subs.link_requested")} <Moment at={link.requested_at} />
                </span>
                {link.decided_at ? (
                  <span>
                    {t("miniapp.subs.link_decided")} <Moment at={link.decided_at} />
                  </span>
                ) : link.status === "pending" ? (
                  <span>
                    {t("miniapp.subs.link_expires")} <Moment at={link.expires_at} />
                  </span>
                ) : null}
              </p>
              <p className="text-xs text-muted">{termsText(link, locale)}</p>
            </li>
          ))}
        </ul>
      )}
    </StackedSheet>
  );
}
