"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Input,
  RadioGroup,
  RadioItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@gerege-systems/ui";
import { ChartColumn, FileDown, FileUp, Nfc, Pencil, Plus, Power, Printer, Store, Upload } from "lucide-react";
import type { DictionaryKey } from "@/shared/i18n";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { errorStatus } from "@/shared/api/error";
import type { DevApp, Environment } from "@/features/miniapp/api/miniapp";
import {
  BATCH_TEMPLATE,
  LABEL_MAX,
  LOCATION_MAX,
  MAX_BATCH,
  PRINT_LAYOUTS,
  SHEET_GET_MAX,
  batchIssueRow,
  csvDataRows,
  miniappTerminalsApi,
  sheetFitsGet,
  terminalBody,
  validateTerminal,
  type BatchResult,
  type PrintLayout,
  type PrintLocale,
  type SubMerchant,
  type Terminal,
  type TerminalStats,
  type TerminalValues,
} from "@/features/miniapp/api/miniapp-terminals";
import { StackedSheet, appear } from "@/shared/motion";
import { CopyButton, IconChip, MiniappState, appearing } from "../parts";
import { ConfirmSheet, saveText } from "../sheets";
import { codeOf, issuesByField, issuesOf } from "../form";
import { lastDays, type DateRange } from "../analytics";
import { Moment, Money, NoPermission, RangeFields, describePaymentError, saveFile } from "../payments/parts";
import { DocsLink, EnvSwitch, TestModeBanner, defaultEnvironment } from "./env-parts";

type Translate = (key: DictionaryKey, vars?: Record<string, string | number>) => string;

// Refusals of the registry routes, by code, in the reader's language (the
// module writes its own messages in Mongolian only). Anything not here is the
// money screens' list, then the mini app console's, then the platform's.
const BY_CODE: Record<string, DictionaryKey> = {
  reference_taken: "miniapp.terminals.refusal.reference_taken",
  invalid_sub_merchant: "miniapp.terminals.refusal.invalid_sub_merchant",
  too_many_terminals: "miniapp.terminals.refusal.too_many_terminals",
  no_terminals: "miniapp.terminals.refusal.no_terminals",
  code_immutable: "miniapp.subs.refusal.code_immutable",
  sub_merchant_disabled: "miniapp.subs.refusal.sub_merchant_disabled",
  account_unsupported: "miniapp.subs.refusal.account_unsupported",
  no_admin: "miniapp.subs.refusal.no_admin",
  settlements_unavailable: "miniapp.settlements.refusal.unavailable",
};

/** What a failed registry or settlement request says on screen. */
export function describeRegistryError(err: unknown, t: Translate): string {
  const code = codeOf(err);
  if (code && BY_CODE[code]) return t(BY_CODE[code]);
  // A CSV the module could not read: its own sentence names the column or line.
  if (code === "invalid_csv") {
    const message = (err as { message?: unknown } | null)?.message;
    return typeof message === "string" && message
      ? t("miniapp.terminals.refusal.invalid_csv", { reason: message })
      : t("miniapp.terminals.refusal.invalid_csv_generic");
  }
  return describePaymentError(err, t);
}

/**
 * A tab's first request failed. A role the member lacks says which; a
 * deployment that has the routes switched off (503 — no PUBLIC_ORIGIN for
 * terminals, no settlement store) says what is off, not "mini apps are off";
 * an older module's 404 is "not yet".
 */
export function RegistryState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useI18n();
  if (errorStatus(error) === 403 && codeOf(error) === "permission_required") {
    const permission = (error as { body?: { permission?: unknown } } | null)?.body?.permission;
    return <NoPermission permission={typeof permission === "string" ? permission : undefined} />;
  }
  if (errorStatus(error) === 503 && codeOf(error)) {
    return (
      <EmptyState
        className="motion-appear rounded-xl border border-line bg-surface py-16"
        icon={<Power />}
        title={t("miniapp.registry.unavailable_title")}
        description={describeRegistryError(error, t)}
      />
    );
  }
  return <MiniappState error={error} onRetry={onRetry} feature />;
}

const STATUS_TONE = { active: "success", disabled: "neutral" } as const;
type Shown = "active" | "disabled" | "all";
const NO_OWNER = "__none";

/** Which terminals a filter keeps: status, then a label, location, code or reference containing the text. */
export function filterTerminals(list: readonly Terminal[], shown: Shown, text: string): Terminal[] {
  const needle = text.trim().toLowerCase();
  return list.filter((term) => {
    if (shown !== "all" && term.status !== shown) return false;
    if (!needle) return true;
    return [term.label, term.location, term.code, term.reference ?? ""].some((v) => v.toLowerCase().includes(needle));
  });
}

/** What the sheet prints: the chosen active terminals in list order, or — none chosen — every active one (the module's default). */
export function printTargets(
  list: readonly Terminal[],
  selected: ReadonlySet<string>,
): { ids: string[] | undefined; count: number; skipped: number } {
  const active = list.filter((term) => term.status === "active");
  if (selected.size === 0) return { ids: undefined, count: active.length, skipped: 0 };
  const ids = active.filter((term) => selected.has(term.id)).map((term) => term.id);
  return { ids, count: ids.length, skipped: selected.size - ids.length };
}

/**
 * A merchant's terminals (docs/developer-platform.md §4.1 «Терминал», §5.5):
 * every machine, till and sticker a person pays at, each with the URL its QR
 * and NFC tag carry. Registered one by one or from a spreadsheet, changed,
 * switched off (an open basket on a disabled terminal cannot be paid),
 * counted, and printed as a sheet of stickers.
 *
 * The registry is one for both environments, so a change here moves the live
 * fleet; the module asks `miniapp.manage` of a write and `miniapp.develop` of
 * a batch, and the buttons follow. Everyone who can read may print and count.
 */
export function TerminalsTab({ app, manage }: { app: DevApp; manage: boolean }) {
  const { t } = useI18n();
  const { can } = useAccess();
  const develop = manage && can("miniapp.develop");
  const [terminals, setTerminals] = useState<Terminal[] | null>(null);
  const [subs, setSubs] = useState<SubMerchant[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [shown, setShown] = useState<Shown>("active");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [editing, setEditing] = useState<Terminal | "new" | null>(null);
  const [disabling, setDisabling] = useState<Terminal | null>(null);
  const [importing, setImporting] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [counting, setCounting] = useState<Terminal | null>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const id = ++request.current;
    try {
      const [list, owners] = await Promise.all([
        miniappTerminalsApi.terminals(app.id),
        // The names beside each terminal; a list without them still works.
        miniappTerminalsApi.subMerchants(app.id).catch(() => ({ data: [] as SubMerchant[] })),
      ]);
      if (id !== request.current) return;
      setTerminals(list.data || []);
      setSubs(owners.data || []);
      setError(null);
    } catch (err) {
      if (id === request.current) setError(err);
    }
  }, [app.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const owners = useMemo(() => new Map(subs.map((sub) => [sub.id, sub])), [subs]);
  const visible = useMemo(() => filterTerminals(terminals ?? [], shown, text), [terminals, shown, text]);
  const target = useMemo(() => printTargets(terminals ?? [], selected), [terminals, selected]);

  function replace(updated: Terminal) {
    setTerminals((current) => {
      const list = current || [];
      return list.some((term) => term.id === updated.id)
        ? list.map((term) => (term.id === updated.id ? updated : term))
        : [...list, updated];
    });
  }

  async function setStatus(term: Terminal, status: Terminal["status"]) {
    const updated = await miniappTerminalsApi.updateTerminal(app.id, term.id, { status });
    replace(updated);
    toast({ variant: "success", title: status === "active" ? t("miniapp.terminals.enabled") : t("miniapp.terminals.disabled_done") });
  }

  async function enable(term: Terminal) {
    try {
      await setStatus(term, "active");
    } catch (err) {
      toast({ variant: "danger", title: describeRegistryError(err, t) });
    }
  }

  function toggleSelected(id: string, on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  if (error && !terminals) return <RegistryState error={error} onRetry={() => void load()} />;

  const allVisibleSelected = visible.length > 0 && visible.every((term) => selected.has(term.id));
  const someVisibleSelected = visible.some((term) => selected.has(term.id));

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-4")}>
        <div className="flex flex-wrap items-start gap-3">
          <IconChip tone="accent">
            <Store />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.terminals.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.terminals.subtitle")}</p>
          </div>
        </div>
        <Alert variant="info">{t("miniapp.terminals.one_registry")}</Alert>
        <div className="flex flex-wrap items-center gap-2">
          {manage ? (
            <Button variant="primary" leadingIcon={<Plus aria-hidden />} disabled={!terminals} onClick={() => setEditing("new")}>
              {t("miniapp.terminals.add")}
            </Button>
          ) : null}
          {develop ? (
            <Button variant="outline" leadingIcon={<FileUp aria-hidden />} disabled={!terminals} onClick={() => setImporting(true)}>
              {t("miniapp.terminals.import")}
            </Button>
          ) : null}
          <Button
            variant="outline"
            leadingIcon={<Printer aria-hidden />}
            disabled={!terminals || target.count === 0}
            onClick={() => setPrinting(true)}
          >
            {selected.size > 0 ? t("miniapp.terminals.print_selected", { count: target.count }) : t("miniapp.terminals.print_all")}
          </Button>
          {selected.size > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              {t("miniapp.terminals.clear_selection")}
            </Button>
          ) : null}
          <DocsLink className="ms-auto">{t("miniapp.terminals.guide")}</DocsLink>
        </div>
        {!manage ? (
          <p className="text-xs text-muted">{t("miniapp.terminals.read_only")}</p>
        ) : manage && !develop ? (
          <p className="text-xs text-muted">{t("miniapp.terminals.need_develop")}</p>
        ) : null}
      </Card>

      <Card padding="none" {...appearing(1)}>
        <div className="flex flex-wrap items-end gap-3 border-b border-line p-4">
          <Input
            label={t("miniapp.terminals.search")}
            size="sm"
            className="w-full max-w-xs"
            value={text}
            placeholder={t("miniapp.terminals.search_placeholder")}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="inline-flex gap-1 rounded-lg bg-background-muted p-1" role="group" aria-label={t("miniapp.terminals.show")}>
            {(["active", "disabled", "all"] as const).map((value) => (
              <Button
                key={value}
                size="sm"
                variant={shown === value ? "secondary" : "ghost"}
                aria-pressed={shown === value}
                onClick={() => setShown(value)}
              >
                {t(`miniapp.terminals.show_${value}`)}
              </Button>
            ))}
          </div>
          {terminals ? (
            <p className="tabular ms-auto text-xs text-muted">
              {t("miniapp.terminals.count", { shown: visible.length, total: terminals.length })}
            </p>
          ) : null}
        </div>
        {!terminals ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : terminals.length === 0 ? (
          <EmptyState
            className="py-12"
            icon={<Store />}
            title={t("miniapp.terminals.empty")}
            description={t("miniapp.terminals.empty_body")}
            action={
              manage ? (
                <Button variant="outline" size="sm" leadingIcon={<Plus aria-hidden />} onClick={() => setEditing("new")}>
                  {t("miniapp.terminals.add")}
                </Button>
              ) : undefined
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState className="py-12" icon={<Store />} title={t("miniapp.terminals.empty_filtered")} />
        ) : (
          <Table containerClassName="rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    hideLabel
                    label={t("miniapp.terminals.select_all")}
                    checked={allVisibleSelected ? true : someVisibleSelected ? "indeterminate" : false}
                    onCheckedChange={(on) => visible.forEach((term) => toggleSelected(term.id, on === true))}
                  />
                </TableHead>
                <TableHead>{t("miniapp.terminals.col.terminal")}</TableHead>
                <TableHead>{t("miniapp.terminals.col.code")}</TableHead>
                <TableHead>{t("miniapp.terminals.col.owner")}</TableHead>
                <TableHead>{t("miniapp.terminals.col.status")}</TableHead>
                <TableHead align="right">{t("miniapp.terminals.col.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((term, i) => {
                const anim = appear(i % 20);
                const owner = term.sub_merchant ? owners.get(term.sub_merchant) : null;
                return (
                  <TableRow key={term.id} className={anim.className} style={anim.style}>
                    <TableCell>
                      <Checkbox
                        hideLabel
                        label={t("miniapp.terminals.select_for", { label: term.label })}
                        checked={selected.has(term.id)}
                        onCheckedChange={(on) => toggleSelected(term.id, on === true)}
                      />
                    </TableCell>
                    <TableCell>
                      <span className="block max-w-56 truncate text-sm font-medium text-foreground">{term.label}</span>
                      {term.location ? <span className="block max-w-56 truncate text-xs text-muted">{term.location}</span> : null}
                      {term.reference ? (
                        <span className="block max-w-56 truncate font-mono text-[11px] text-muted">{term.reference}</span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-1">
                        <code className="font-mono text-xs text-foreground">{term.code}</code>
                        <CopyButton value={term.url} label={t("miniapp.terminals.copy_url_for", { label: term.label })} />
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {term.sub_merchant ? (
                        owner ? (
                          owner.display_name
                        ) : (
                          <span className="font-mono text-xs text-muted">{term.sub_merchant.slice(0, 8)}</span>
                        )
                      ) : (
                        <span className="text-muted">{t("miniapp.terminals.own")}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="subtle" tone={STATUS_TONE[term.status] ?? "neutral"} dot>
                        {t(`miniapp.registry.status.${term.status}`)}
                      </Badge>
                    </TableCell>
                    <TableCell align="right">
                      <span className="inline-flex flex-wrap justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          leadingIcon={<ChartColumn aria-hidden />}
                          onClick={() => setCounting(term)}
                          aria-label={t("miniapp.terminals.stats_for", { label: term.label })}
                        >
                          {t("miniapp.terminals.stats")}
                        </Button>
                        {manage ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            leadingIcon={<Pencil aria-hidden />}
                            onClick={() => setEditing(term)}
                            aria-label={t("miniapp.terminals.edit_for", { label: term.label })}
                          >
                            {t("miniapp.terminals.edit")}
                          </Button>
                        ) : null}
                        {manage ? (
                          term.status === "active" ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDisabling(term)}
                              aria-label={t("miniapp.terminals.disable_for", { label: term.label })}
                            >
                              {t("miniapp.terminals.disable")}
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void enable(term)}
                              aria-label={t("miniapp.terminals.enable_for", { label: term.label })}
                            >
                              {t("miniapp.terminals.enable")}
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
        {error && terminals ? (
          <div className="px-4 pb-3">
            <Alert variant="danger">{describeRegistryError(error, t)}</Alert>
          </div>
        ) : null}
      </Card>

      <TerminalSheet
        app={app}
        terminal={editing === "new" ? null : editing}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        subs={subs}
        onSaved={(term, created) => {
          replace(term);
          toast({
            variant: "success",
            title: created ? t("miniapp.terminals.created", { code: term.code }) : t("miniapp.terminals.saved"),
          });
        }}
      />
      <ConfirmSheet
        open={!!disabling}
        onOpenChange={(open) => !open && setDisabling(null)}
        title={t("miniapp.terminals.disable_title")}
        description={t("miniapp.terminals.disable_body")}
        confirmLabel={t("miniapp.terminals.disable")}
        destructive
        onConfirm={async () => {
          if (disabling) await setStatus(disabling, "disabled");
        }}
      >
        {disabling ? (
          <p className="rounded-lg border border-line bg-surface-2 p-3 text-sm">
            <span className="font-medium text-foreground">{disabling.label}</span> ·{" "}
            <code className="font-mono text-xs">{disabling.code}</code>
          </p>
        ) : null}
      </ConfirmSheet>
      <BatchSheet app={app} open={importing} onOpenChange={setImporting} onDone={() => void load()} />
      <PrintSheet
        app={app}
        open={printing}
        onOpenChange={setPrinting}
        ids={target.ids}
        count={target.count}
        skipped={target.skipped}
        manage={manage}
      />
      <StatsSheet app={app} terminal={counting} onClose={() => setCounting(null)} />
    </div>
  );
}

// ------------------------------------------------------------ one terminal

function valuesOf(term: Terminal | null): TerminalValues {
  return {
    label: term?.label ?? "",
    location: term?.location ?? "",
    reference: term?.reference ?? "",
    sub_merchant_id: term?.sub_merchant ?? "",
  };
}

const FIELD_ERROR: Record<string, DictionaryKey> = {
  required: "miniapp.terminals.error_label",
  too_long: "miniapp.registry.error_too_long",
  invalid: "miniapp.terminals.error_reference",
};

/**
 * Registering a terminal, or changing one: the label a person sees on the
 * payment sheet before Face ID, where it is, the developer's own id for the
 * machine (unique in the app — the same one again answers the terminal
 * already registered), and whose payments it takes.
 */
function TerminalSheet({
  app,
  terminal,
  open,
  onOpenChange,
  subs,
  onSaved,
}: {
  app: DevApp;
  terminal: Terminal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subs: readonly SubMerchant[];
  onSaved: (terminal: Terminal, created: boolean) => void;
}) {
  const { t } = useI18n();
  const [values, setValues] = useState<TerminalValues>(() => valuesOf(terminal));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValues(valuesOf(terminal));
    setErrors({});
    setFailure("");
  }, [open, terminal]);

  const set = (field: keyof TerminalValues, value: string) => setValues((current) => ({ ...current, [field]: value }));
  // An owner that has been switched off stays offered for the terminal that already has it.
  const choices = subs.filter((sub) => sub.status === "active" || sub.id === terminal?.sub_merchant);

  async function save() {
    const local = validateTerminal(values);
    const shown: Record<string, string> = {};
    for (const [field, kind] of Object.entries(local))
      shown[field] = t(FIELD_ERROR[kind], { max: field === "label" ? LABEL_MAX : LOCATION_MAX });
    setErrors(shown);
    if (Object.keys(shown).length > 0) return;
    setSaving(true);
    setFailure("");
    try {
      if (terminal) {
        const patch = terminalBody(values, terminal);
        const saved = Object.keys(patch).length ? await miniappTerminalsApi.updateTerminal(app.id, terminal.id, patch) : terminal;
        onOpenChange(false);
        onSaved(saved, false);
      } else {
        const created = await miniappTerminalsApi.createTerminal(app.id, terminalBody(values));
        onOpenChange(false);
        onSaved(created, true);
      }
    } catch (err) {
      const byField = issuesByField(issuesOf(err));
      setErrors({
        label: byField.label,
        location: byField.location,
        reference: byField.reference,
        sub_merchant_id: byField.sub_merchant_id,
      });
      setFailure(describeRegistryError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={onOpenChange}
      title={terminal ? t("miniapp.terminals.edit_title") : t("miniapp.terminals.add_title")}
      description={terminal ? terminal.code : t("miniapp.terminals.add_subtitle")}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={() => onOpenChange(false)}>
            {t("base.action.cancel")}
          </Button>
          <Button variant="primary" className="flex-1" loading={saving} onClick={() => void save()}>
            {terminal ? t("miniapp.terminals.save") : t("miniapp.terminals.add")}
          </Button>
        </div>
      }
    >
      <Input
        label={t("miniapp.terminals.field.label")}
        maxLength={LABEL_MAX}
        value={values.label}
        placeholder={t("miniapp.terminals.field.label_placeholder")}
        error={errors.label || undefined}
        helperText={t("miniapp.terminals.field.label_hint")}
        onChange={(event) => set("label", event.target.value)}
      />
      <Input
        label={t("miniapp.terminals.field.location")}
        maxLength={LOCATION_MAX}
        value={values.location}
        error={errors.location || undefined}
        onChange={(event) => set("location", event.target.value)}
      />
      <Input
        label={t("miniapp.terminals.field.reference")}
        className="[&_input]:font-mono"
        maxLength={64}
        autoComplete="off"
        value={values.reference}
        placeholder="vm-7"
        error={errors.reference || undefined}
        helperText={t("miniapp.terminals.field.reference_hint")}
        onChange={(event) => set("reference", event.target.value)}
      />
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">{t("miniapp.terminals.field.owner")}</p>
        <Select value={values.sub_merchant_id || NO_OWNER} onValueChange={(next) => set("sub_merchant_id", next === NO_OWNER ? "" : next)}>
          <SelectTrigger aria-label={t("miniapp.terminals.field.owner")} />
          <SelectContent>
            <SelectItem value={NO_OWNER}>{t("miniapp.terminals.own")}</SelectItem>
            {choices.map((sub) => (
              <SelectItem key={sub.id} value={sub.id}>
                {sub.display_name} ({sub.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted">{errors.sub_merchant_id || t("miniapp.terminals.field.owner_hint")}</p>
      </div>
      {terminal ? <CopyUrl url={terminal.url} /> : null}
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}

function CopyUrl({ url }: { url: string }) {
  const { t } = useI18n();
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-foreground">{t("miniapp.terminals.url")}</p>
      <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 py-1 ps-3 pe-1">
        <code className="min-w-0 flex-1 truncate py-1 font-mono text-xs text-foreground">{url}</code>
        <CopyButton value={url} label={t("miniapp.terminals.copy_url")} />
      </div>
      <p className="text-xs text-muted">{t("miniapp.terminals.url_hint")}</p>
    </div>
  );
}

// ----------------------------------------------------------------- a batch

const RESULT_TONE = { created: "success", existing: "info", failed: "danger", skipped: "warning" } as const;

/**
 * Up to 500 terminals from a spreadsheet. The file goes to the module as it
 * is — its reader is the API's, so what the console accepts is exactly what a
 * server's batch accepts. Every row is checked before anything is written and
 * one bad row refuses the batch, each issue at its row; then each row answers
 * on its own: created, already registered under its reference (a batch that
 * timed out is sent again as it was), failed, or not tried.
 */
function BatchSheet({
  app,
  open,
  onOpenChange,
  onDone,
}: {
  app: DevApp;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<BatchResult | null>(null);
  const [issues, setIssues] = useState<{ row: number; field: string; message: string }[]>([]);
  const [failure, setFailure] = useState("");
  const [sending, setSending] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const rows = csvDataRows(csv);

  useEffect(() => {
    if (!open) return;
    setCsv("");
    setResult(null);
    setIssues([]);
    setFailure("");
  }, [open]);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    setCsv(await chosen.text());
    setResult(null);
    setIssues([]);
    setFailure("");
  }

  async function send() {
    if (rows === 0) {
      setFailure(t("miniapp.terminals.batch.error_empty"));
      return;
    }
    if (rows > MAX_BATCH) {
      setFailure(t("miniapp.terminals.batch.error_too_many", { max: MAX_BATCH }));
      return;
    }
    setSending(true);
    setFailure("");
    setIssues([]);
    try {
      const answer = await miniappTerminalsApi.batchCsv(app.id, csv);
      setResult(answer);
      onDone();
    } catch (err) {
      const found = issuesOf(err).map((issue) => {
        const at = batchIssueRow(issue.path);
        return { row: at ? at.index + 1 : 0, field: at?.field ?? issue.path, message: issue.message };
      });
      setIssues(found);
      setFailure(found.length > 0 ? t("miniapp.terminals.batch.refused", { count: found.length }) : describeRegistryError(err, t));
    } finally {
      setSending(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("miniapp.terminals.batch.title")}
      description={t("miniapp.terminals.batch.subtitle", { max: MAX_BATCH })}
      footer={
        result ? (
          <Button variant="primary" className="w-full" onClick={() => onOpenChange(false)}>
            {t("miniapp.terminals.batch.done")}
          </Button>
        ) : (
          <div className="flex w-full gap-2">
            <Button variant="outline" className="flex-1" disabled={sending} onClick={() => onOpenChange(false)}>
              {t("base.action.cancel")}
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              loading={sending}
              leadingIcon={<Upload aria-hidden />}
              disabled={rows === 0}
              onClick={() => void send()}
            >
              {t("miniapp.terminals.batch.send", { count: rows })}
            </Button>
          </div>
        )
      }
    >
      {result ? (
        <BatchOutcome result={result} />
      ) : (
        <>
          <p className="text-xs text-muted">{t("miniapp.terminals.batch.columns")}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" leadingIcon={<FileUp aria-hidden />} onClick={() => file.current?.click()}>
              {t("miniapp.terminals.batch.choose")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={<FileDown aria-hidden />}
              onClick={() => saveText("terminals.csv", `﻿${BATCH_TEMPLATE}`)}
            >
              {t("miniapp.terminals.batch.template")}
            </Button>
            <input
              ref={file}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(event) => void pick(event)}
            />
          </div>
          <Textarea
            label={t("miniapp.terminals.batch.csv")}
            className="font-mono text-xs"
            rows={10}
            value={csv}
            placeholder={BATCH_TEMPLATE}
            helperText={t("miniapp.terminals.batch.rows", { count: rows })}
            onChange={(event) => {
              setCsv(event.target.value);
              setIssues([]);
              setFailure("");
            }}
          />
          {failure ? (
            <Alert variant="danger" live>
              {failure}
            </Alert>
          ) : null}
          {issues.length > 0 ? (
            <ul
              className="max-h-60 space-y-1 overflow-y-auto rounded-lg border border-line p-3 text-xs"
              aria-label={t("miniapp.terminals.batch.issues")}
            >
              {issues.map((issue, i) => (
                <li key={i} className="text-danger">
                  {issue.row > 0
                    ? t("miniapp.terminals.batch.issue_row", { row: issue.row, line: issue.row + 1, field: issue.field })
                    : issue.field}
                  : {issue.message}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </StackedSheet>
  );
}

function BatchOutcome({ result }: { result: BatchResult }) {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      <Alert
        variant={result.failed > 0 || result.skipped > 0 ? "warning" : "success"}
        live
        title={t("miniapp.terminals.batch.result_title")}
      >
        {t("miniapp.terminals.batch.result", {
          created: result.created,
          existing: result.existing,
          failed: result.failed,
          skipped: result.skipped,
        })}
      </Alert>
      {result.skipped > 0 ? <p className="text-xs text-muted">{t("miniapp.terminals.batch.skipped_hint")}</p> : null}
      <ul
        className="max-h-96 divide-y divide-line overflow-y-auto rounded-lg border border-line"
        aria-label={t("miniapp.terminals.batch.rows_result")}
      >
        {result.data.map((row) => (
          <li key={row.index} className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs">
            <span className="tabular w-10 shrink-0 text-muted">#{row.index + 1}</span>
            <Badge variant="subtle" tone={RESULT_TONE[row.status] ?? "neutral"}>
              {t(`miniapp.terminals.batch.status.${row.status}`)}
            </Badge>
            {row.terminal ? (
              <>
                <span className="min-w-0 flex-1 truncate text-foreground">{row.terminal.label}</span>
                <code className="font-mono text-foreground">{row.terminal.code}</code>
              </>
            ) : (
              <span className="min-w-0 flex-1 truncate text-danger">
                {row.error ? t(BY_CODE[row.error.code] ?? "miniapp.terminals.batch.row_failed") : null}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// -------------------------------------------------------------- the sheet

/**
 * The stickers, as a PDF the module draws (QR of each terminal's URL, «pay
 * with Gerege App», its label and location, the code to type, where the NFC
 * tag goes): 24 to an A4 sheet, one label a page for a label printer (50 or
 * 40 mm — 40 is the NFC sticker), or a desk tent card. The browser saves it.
 */
function PrintSheet({
  app,
  open,
  onOpenChange,
  ids,
  count,
  skipped,
  manage,
}: {
  app: DevApp;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ids: string[] | undefined;
  count: number;
  skipped: number;
  manage: boolean;
}) {
  const { t, locale } = useI18n();
  const [layout, setLayout] = useState<PrintLayout>("a4-24");
  const [sheetLocale, setSheetLocale] = useState<PrintLocale>(locale === "mn" ? "mn" : "en");
  const [crop, setCrop] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  // More than the reader's GET carries is the manager's POST (src/features/miniapp/api/miniapp-terminals.ts).
  const blocked = !manage && !sheetFitsGet(ids);

  useEffect(() => {
    if (open) setFailure("");
  }, [open]);

  async function download() {
    setBusy(true);
    setFailure("");
    try {
      const file = await miniappTerminalsApi.printSheet(
        app.id,
        { terminal_ids: ids, layout, locale: sheetLocale, crop_marks: crop },
        app.slug,
      );
      saveFile(file.blob, file.filename);
      toast({ variant: "success", title: t("miniapp.terminals.print.saved", { count }) });
    } catch (err) {
      setFailure(describeRegistryError(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("miniapp.terminals.print.title")}
      description={ids ? t("miniapp.terminals.print.selected", { count }) : t("miniapp.terminals.print.all", { count })}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={busy} onClick={() => onOpenChange(false)}>
            {t("base.action.cancel")}
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            loading={busy}
            disabled={blocked || count === 0}
            leadingIcon={<FileDown aria-hidden />}
            onClick={() => void download()}
          >
            {t("miniapp.terminals.print.download")}
          </Button>
        </div>
      }
    >
      {skipped > 0 ? <Alert variant="warning">{t("miniapp.terminals.print.skipped", { count: skipped })}</Alert> : null}
      {blocked ? <Alert variant="warning">{t("miniapp.terminals.print.too_many_for_reader", { max: SHEET_GET_MAX })}</Alert> : null}
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-foreground">{t("miniapp.terminals.print.layout")}</legend>
        <RadioGroup value={layout} onValueChange={(value) => setLayout(value as PrintLayout)}>
          {PRINT_LAYOUTS.map((value) => (
            <RadioItem
              key={value}
              value={value}
              label={t(`miniapp.terminals.print.layout_${value.replace("-", "_")}`)}
              description={t(`miniapp.terminals.print.layout_${value.replace("-", "_")}_hint`)}
            />
          ))}
        </RadioGroup>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-foreground">{t("miniapp.terminals.print.locale")}</legend>
        <RadioGroup value={sheetLocale} onValueChange={(value) => setSheetLocale(value as PrintLocale)}>
          <RadioItem value="mn" label="Монгол" />
          <RadioItem value="en" label="English" />
        </RadioGroup>
        <p className="text-xs text-muted">{t("miniapp.terminals.print.locale_hint")}</p>
      </fieldset>
      <Switch
        label={t("miniapp.terminals.print.crop")}
        description={t("miniapp.terminals.print.crop_hint")}
        checked={crop}
        onCheckedChange={setCrop}
      />
      <div className="flex gap-3 rounded-lg border border-line bg-surface-2 p-3">
        <Nfc className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">{t("miniapp.terminals.print.nfc_title")}</p>
          <p className="text-xs text-muted">{t("miniapp.terminals.print.nfc_body")}</p>
        </div>
      </div>
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}

// --------------------------------------------------------------- the stats

/** A share as a whole percentage, or null when there is nothing to divide. */
export function claimRate(day: Pick<TerminalStats["totals"], "intents" | "claimed">): number | null {
  return day.intents > 0 ? Math.round((day.claimed / day.intents) * 100) : null;
}

/**
 * One terminal's numbers over a range of Ulaanbaatar days: the baskets it
 * opened, how many a person took to the payment sheet («уншуулалт ↔ төлбөр»
 * — a terminal whose scans do not turn into payments is worth a look), what
 * was paid and refunded, its last payment and the basket open on it now.
 */
function StatsSheet({ app, terminal, onClose }: { app: DevApp; terminal: Terminal | null; onClose: () => void }) {
  const { t } = useI18n();
  const [env, setEnv] = useState<Environment>(() => defaultEnvironment(app));
  const [range, setRange] = useState<DateRange>(() => lastDays());
  const [stats, setStats] = useState<TerminalStats | null>(null);
  const [error, setError] = useState<unknown>(null);
  const request = useRef(0);
  const tid = terminal?.id;

  const load = useCallback(async () => {
    if (!tid) return;
    const id = ++request.current;
    setStats(null);
    setError(null);
    try {
      const answer = await miniappTerminalsApi.stats(app.id, tid, { from: range.from, to: range.to, environment: env });
      if (id === request.current) setStats(answer);
    } catch (err) {
      if (id === request.current) setError(err);
    }
  }, [app.id, tid, range, env]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = stats ? stats.days.filter((day) => day.intents > 0 || day.captured_amount > 0 || day.refunded_amount > 0).reverse() : [];
  const rate = stats ? claimRate(stats.totals) : null;
  const paymentLink = (pi: string) => `/apps/miniapp/payments?env=${env}&pi=${encodeURIComponent(pi)}`;

  return (
    <StackedSheet
      open={!!terminal}
      onOpenChange={(open) => !open && onClose()}
      title={t("miniapp.terminals.stats_title", { label: terminal?.label ?? "" })}
      description={terminal?.code}
    >
      <div className="flex flex-wrap items-center gap-3">
        <EnvSwitch value={env} onChange={setEnv} />
      </div>
      {env === "test" ? <TestModeBanner /> : null}
      <RangeFields range={range} onRange={setRange} />
      {error ? (
        <Alert variant="danger" live>
          {describeRegistryError(error, t)}
        </Alert>
      ) : !stats ? (
        <div className="grid grid-cols-2 gap-2" role="status" aria-label={t("base.message.loading")}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2">
            <Tile label={t("miniapp.terminals.stats.intents")} value={String(stats.totals.intents)} />
            <Tile
              label={t("miniapp.terminals.stats.claimed")}
              value={rate === null ? String(stats.totals.claimed) : `${stats.totals.claimed} · ${rate}%`}
            />
            <Tile label={t("miniapp.terminals.stats.captured")} value={<Money amount={stats.totals.captured_amount} />} />
            <Tile label={t("miniapp.terminals.stats.refunded")} value={<Money amount={stats.totals.refunded_amount} />} />
          </dl>
          <ul className="flex flex-wrap gap-1.5" aria-label={t("miniapp.terminals.stats.by_status")}>
            {Object.entries(stats.totals.payments)
              .filter(([, n]) => n > 0)
              .map(([status, n]) => (
                <li key={status}>
                  <Badge variant="outline">
                    <span className="font-mono text-[11px]">{status}</span> <span className="tabular">{n}</span>
                  </Badge>
                </li>
              ))}
          </ul>
          <div className="space-y-2 rounded-lg border border-line p-3 text-sm">
            <p className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted">{t("miniapp.terminals.stats.last_payment")}</span>
              {stats.last_payment ? (
                <Link href={paymentLink(stats.last_payment.id)} className="inline-flex items-center gap-2 hover:underline">
                  <Money amount={stats.last_payment.amount} className="font-medium" />
                  <Moment at={stats.last_payment.confirmed_at} className="text-xs text-muted" />
                </Link>
              ) : (
                <span className="text-muted">—</span>
              )}
            </p>
            <p className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted">{t("miniapp.terminals.stats.open_intent")}</span>
              {stats.open_intent ? (
                <Link href={paymentLink(stats.open_intent.id)} className="inline-flex items-center gap-2 hover:underline">
                  <Money amount={stats.open_intent.amount} className="font-medium" />
                  <span className="text-xs text-muted">{t("miniapp.terminals.stats.until")}</span>
                  <Moment at={stats.open_intent.expires_at} className="text-xs text-muted" />
                </Link>
              ) : (
                <span className="text-muted">{t("miniapp.terminals.stats.none_open")}</span>
              )}
            </p>
          </div>
          {active.length === 0 ? (
            <p className="text-sm text-muted">{t("miniapp.terminals.stats.empty")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("miniapp.terminals.stats.day")}</TableHead>
                  <TableHead align="right">{t("miniapp.terminals.stats.intents")}</TableHead>
                  <TableHead align="right">{t("miniapp.terminals.stats.claimed")}</TableHead>
                  <TableHead align="right">{t("miniapp.terminals.stats.captured")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {active.map((day) => (
                  <TableRow key={day.date}>
                    <TableCell className="tabular text-xs">{day.date}</TableCell>
                    <TableCell align="right" className="tabular">
                      {day.intents}
                    </TableCell>
                    <TableCell align="right" className="tabular">
                      {day.claimed}
                    </TableCell>
                    <TableCell align="right">
                      <Money amount={day.captured_amount} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="text-xs text-muted">{t("miniapp.terminals.stats.timezone", { timezone: stats.timezone })}</p>
        </>
      )}
    </StackedSheet>
  );
}

function Tile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-surface-2 p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="tabular mt-1 text-lg font-semibold text-foreground">{value}</dd>
    </div>
  );
}
