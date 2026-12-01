"use client";

/**
 * The append-only operator ledger — the operators screen's second tab
 * (app/cp/operators?tab=audit): who did what is read beside who may.
 *
 * It reads an API that has existed since CP-1. The vertical rule is not
 * decoration: it makes the ordering and the fact that entries only accumulate
 * legible before somebody opens the before/after payloads.
 */

import React, { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import { Download, Filter, RefreshCw, ScrollText, SearchX, Inbox } from "lucide-react";

import { cp, type AuditEntry } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoment } from "@/shared/datetime";
import { useUrlState } from "@/shared/hooks/url-state";
import { saveBlob } from "@/shell/save-blob";
import { auditCSV } from "@/shared/audit-action";

interface AuditFilters extends Record<string, string> {
  action: string;
  target_type: string;
  target_id: string;
}

const EMPTY_FILTERS: AuditFilters = { action: "", target_type: "", target_id: "" };

export default function AuditTrail() {
  const { t } = useI18n();
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  // Хэрэглэгдэж буй шүүлтүүр нь хаягт амьдарна: аудитор олсон мөрөө хамт
  // ажиллагсаддаа линкээр явуулах ёстой бөгөөд refresh нь ажлыг нь
  // тэглэхгүй. Маягтын ноорог локал хэвээр — «Хайх» дарж л хэрэгжинэ.
  const [filters, setFilters] = useUrlState<AuditFilters>(EMPTY_FILTERS);
  const [draft, setDraft] = useState<AuditFilters>(filters);
  const [failure, setFailure] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // `signal` is the effect that asked: a ledger for filters the auditor has
  // since replaced must not land on top of the newer one.
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setRefreshing(true);
      try {
        const answer = await cp.audit(filters);
        if (signal?.aborted) return;
        setEntries(answer.entries);
        setFailure("");
      } catch (error) {
        if (signal?.aborted) return;
        setFailure(describeError(error, t));
      } finally {
        if (!signal?.aborted) setRefreshing(false);
      }
    },
    [filters, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // In an app the shell can refuse the file or fail to write it; closing its dialog is not a failure.
  async function exportCSV() {
    if (!entries) return;
    try {
      await saveBlob(new Blob([auditCSV(entries)], { type: "text/csv;charset=utf-8" }), "operator-audit.csv");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setFilters(trimmed(draft));
  }

  // Шүүлтүүр тавигдсан эсэх — хоосон байдлын аль хариултыг харуулахыг шийднэ.
  const filtered = Object.values(filters).some((value) => value !== "");

  function clear() {
    setDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 text-warning">
            <ScrollText className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-[0.18em]">{t("cp.audit.append_only")}</span>
          </div>
          <h2 className="mt-2 text-lg font-semibold text-foreground">{t("cp.section.audit")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">{t("cp.audit.hint")}</p>
        </div>
        <button
          type="button"
          onClick={() => void exportCSV()}
          disabled={!entries?.length}
          className="inline-flex items-center gap-2 rounded-lg border border-input bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-hover disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          CSV
        </button>
        <button
          type="button"
          onClick={() => void load()}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg border border-input bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-hover disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          {t("cp.action.refresh")}
        </button>
      </div>

      <form onSubmit={submit} className="rounded-lg border border-line bg-surface p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
          <Filter className="h-4 w-4 text-muted" />
          {t("cp.audit.filter")}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <FilterField
            label={t("cp.field.action")}
            placeholder={t("cp.audit.placeholder_action")}
            value={draft.action}
            onChange={(action) => setDraft((current) => ({ ...current, action }))}
          />
          <FilterField
            label={t("cp.field.target_type")}
            placeholder={t("cp.audit.placeholder_target_type")}
            value={draft.target_type}
            onChange={(target_type) => setDraft((current) => ({ ...current, target_type }))}
          />
          <FilterField
            label={t("cp.field.target_id")}
            placeholder={t("cp.audit.placeholder_target_id")}
            value={draft.target_id}
            onChange={(target_id) => setDraft((current) => ({ ...current, target_id }))}
          />
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={refreshing}
            className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-on-accent transition hover:brightness-105 disabled:opacity-60"
          >
            {t("cp.action.search")}
          </button>
          <button
            type="button"
            onClick={clear}
            className="rounded-lg border border-input px-3 py-2 text-sm text-foreground transition hover:bg-surface-hover"
          >
            {t("cp.action.clear")}
          </button>
        </div>
      </form>

      {failure && (
        <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
          {t("cp.message.load_failed")} {failure}
        </p>
      )}

      {entries === null && !failure && (
        <div role="status" aria-busy="true" className="space-y-3 py-4">
          <span className="sr-only">{t("base.message.loading")}</span>
          {Array.from({ length: 6 }, (_, row) => (
            <Skeleton key={row} className="h-12" />
          ))}
        </div>
      )}

      {/* Хоосон байдлын хоёр шалтгаан хоёр өөр хариултай: бүртгэл хоосон бол
          хэлэх зүйл нь тэр л; шүүлтүүрийн улмаас 0 бол бичлэгүүд БАЙГАА бөгөөд
          уншигчид хэрэгтэй нь буцах зам. Хоёрдугаарт «Цэвэрлэх» товч байхгүй
          бол хэрэглэгч юу нуусныг нь мэдэхгүй хоосон дэлгэц рүү ширтэнэ. */}
      {entries?.length === 0 && (
        <div className="rounded-lg border border-dashed border-input bg-surface px-4">
          {/* Шүүлтүүрийн маягт дээрээ «Цэвэрлэх»-ээ аль хэдийн барьж байгаа
              бөгөөд хоосон үед ч алга болдоггүй — тиймээс энд түүнийг
              давхардуулахгүй. Ялгаа нь өгүүлбэрт: «одоогоор юу ч алга» гэдэг
              нь аль хэдийн байгаа бичлэгүүдийг нуусан хүнд худал хэлж байна. */}
          <EmptyState
            headingLevel={2}
            icon={filtered ? <SearchX aria-hidden /> : <Inbox aria-hidden />}
            title={filtered ? t("cp.audit.empty_filtered") : t("cp.audit.empty")}
          />
        </div>
      )}

      {entries && entries.length > 0 && (
        <ol className="overflow-hidden rounded-lg border border-line bg-surface">
          {entries.map((entry) => (
            <AuditRow key={entry.id} entry={entry} />
          ))}
        </ol>
      )}
    </div>
  );
}

function FilterField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="[&_input]:font-mono"
      />
    </Field>
  );
}

function AuditRow({ entry }: { entry: AuditEntry }) {
  const { t } = useI18n();
  const changed = hasValue(entry.before) || hasValue(entry.after);

  return (
    <li className="grid border-b border-line last:border-b-0 md:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="bg-surface-2 px-4 py-4 text-xs text-muted md:text-end">
        <time dateTime={entry.created_at} className="tabular-nums">
          {formatMoment(entry.created_at)}
        </time>
        <span className="mt-1 block font-mono text-xs text-muted">{entry.ip || "—"}</span>
      </div>

      <div className="relative px-5 py-4 before:absolute before:inset-y-0 before:inset-s-0 before:w-1 before:bg-warning-solid">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="font-mono text-sm text-foreground">{entry.action}</strong>
          <Badge tone="neutral">{entry.target_type}</Badge>
          <Target entry={entry} />
        </div>

        <p className="mt-2 text-sm leading-6 text-foreground">{entry.reason || "—"}</p>
        <p className="mt-2 text-xs text-muted">
          <span className="font-medium text-foreground">{entry.operator_email}</span>
          <span aria-hidden="true"> · </span>
          <span className="font-mono">{entry.operator_id}</span>
        </p>

        {changed && (
          <details className="mt-3 rounded-lg border border-line bg-surface-2 open:bg-surface">
            <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted marker:text-warning">
              {t("cp.audit.change")}
            </summary>
            <div className="grid gap-px border-t border-line bg-surface-2 lg:grid-cols-2">
              <Snapshot label={t("cp.audit.before")} value={entry.before} />
              <Snapshot label={t("cp.audit.after")} value={entry.after} />
            </div>
          </details>
        )}
      </div>
    </li>
  );
}

function Target({ entry }: { entry: AuditEntry }) {
  const value = entry.target_id || "—";
  if (entry.target_type === "tenant" && entry.target_id) {
    return (
      <Link
        href={`/cp/tenants/${encodeURIComponent(entry.target_id)}`}
        className="max-w-full truncate font-mono text-xs text-muted underline decoration-line-strong underline-offset-2 hover:text-foreground"
      >
        {value}
      </Link>
    );
  }
  return <span className="max-w-full truncate font-mono text-xs text-muted">{value}</span>;
}

function Snapshot({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="min-w-0 bg-surface p-3">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap wrap-break-word text-xs leading-5 text-foreground">
        {hasValue(value) ? JSON.stringify(value, null, 2) : "—"}
      </pre>
    </div>
  );
}

function hasValue(value: unknown): boolean {
  return value !== null && value !== undefined;
}

function trimmed(filters: AuditFilters): AuditFilters {
  return {
    action: filters.action.trim(),
    target_type: filters.target_type.trim(),
    target_id: filters.target_id.trim(),
  };
}
