"use client";

/**
 * The reporting screen.
 *
 * It is written against the engine rather than against any report: it asks the
 * API which reports this organisation may run, asks a report to describe itself,
 * renders a form from that description, and draws whatever comes back. Adding a
 * report to a Go module puts it on this screen with no change here — which is
 * the point of a Report being a declaration.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Building2, CalendarClock, Download, FileSpreadsheet, Play, Plus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";

import {
  api,
  type ReportColumn,
  type ReportGroup,
  type ReportMetadata,
  type ReportResult,
  type ReportSchedule,
  type ReportSummary,
} from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { isPlatformReport } from "@/features/reports/platform";
import LiveCards from "@/features/monitoring/live-cards";
import { formatMoment, formatMoney } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { PageHeader } from "@/shell/page-header";
import { BoardSide, useBoardSide } from "@/shared/board-side";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ParamField, ScheduleModal } from "./report-forms";

// The app ids the platform ships, so a group heading reads as a name rather
// than as a reverse-domain string. An app not in this list falls back to its
// id, which is the right answer for a third party's module.
const APP_NAME_KEYS: Record<string, string> = {
  "io.gerege.nexus.organisation": "reports.app.organisation",
  "nexus.platform": "reports.app.platform",
};

// recharts is fetched when a chart is drawn, not with the page.
const ReportChart = dynamic(() => import("./report-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

export default function ReportsPage() {
  const slot = useBoardSide();
  const { t, locale } = useI18n();

  const [groups, setGroups] = useState<ReportGroup[]>([]);
  const [selected, setSelected] = useState<ReportSummary | null>(null);
  const [metadata, setMetadata] = useState<ReportMetadata | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ReportResult | null>(null);
  const [title, setTitle] = useState("");
  // Whether the last run crossed organisations. Kept beside the result rather
  // than derived from it: the two runs answer different questions and the
  // table must never be labelled as one while showing the other.
  const [consolidated, setConsolidated] = useState(false);
  const [byCompany, setByCompany] = useState(true);

  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");

  const [schedules, setSchedules] = useState<ReportSchedule[]>([]);
  const [deliveryConfigured, setDeliveryConfigured] = useState(true);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const label = useCallback(
    (titles: Record<string, string> | undefined, fallback: string) => titles?.[locale] || titles?.mn || titles?.en || fallback,
    [locale],
  );

  useEffect(() => {
    (async () => {
      try {
        const [list, scheduleList] = await Promise.all([api.getReports(), api.getReportSchedules()]);
        setGroups(list.groups || []);
        setSchedules(scheduleList.schedules || []);
        setDeliveryConfigured(scheduleList.delivery_configured);
      } catch (err) {
        setFailure(describeError(err, t));
      } finally {
        setLoading(false);
      }
    })();
  }, [t]);

  // Choosing a report clears the previous one's rows before the new
  // declaration arrives: leaving them up under a new heading is how somebody
  // reads one report's numbers as another's.
  const choose = async (report: ReportSummary) => {
    setSelected(report);
    setResult(null);
    setFailure("");
    setMetadata(null);
    try {
      const meta = await api.getReport(report.key);
      setMetadata(meta);
      setValues(defaultsFor(meta));
    } catch (err) {
      setFailure(describeError(err, t));
    }
  };

  const run = async (across = false) => {
    if (!selected) return;
    setRunning(true);
    setFailure("");
    try {
      const answer = across ? await api.runConsolidatedReport(selected.key, values) : await api.runReport(selected.key, values);
      setResult(answer.result);
      setTitle(answer.title);
      setConsolidated(across);
    } catch (err) {
      setFailure(`${t("reports.message.run_failed")}: ${describeError(err, t)}`);
    } finally {
      setRunning(false);
    }
  };

  const download = async (format: "xlsx" | "csv") => {
    if (!selected) return;
    try {
      const { blob, filename } = await api.exportReport(selected.key, values, format);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setFailure(t("reports.message.export_failed"));
    }
  };

  const reloadSchedules = async () => {
    const list = await api.getReportSchedules();
    setSchedules(list.schedules || []);
    setDeliveryConfigured(list.delivery_configured);
  };

  const removeSchedule = async (id: string) => {
    await api.deleteReportSchedule(id);
    setNotice(t("reports.message.schedule_removed"));
    reloadSchedules();
  };

  // The organisation breakdown, folded away when the reader wants one set of
  // figures. Merging is done here rather than asked of the server: the rows are
  // already in hand, and a second round trip to see the same numbers grouped
  // differently is a round trip for nothing.
  const displayed = useMemo(
    () => (consolidated && !byCompany && result ? mergeOrganisations(result) : result),
    [consolidated, byCompany, result],
  );
  const chart = useMemo(() => chartShape(displayed), [displayed]);

  if (loading)
    return (
      <div className="space-y-3 py-4" role="status" aria-live="polite" aria-busy="true">
        <span className="sr-only">{t("base.message.loading")}</span>
        {Array.from({ length: 4 }, (_, row) => (
          <div key={row} className="flex items-center gap-3">
            <Skeleton variant="circle" className="size-4 shrink-0" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24 shrink-0" />
          </div>
        ))}
      </div>
    );

  const hasReports = groups.some((group) => group.reports.length > 0);

  // On a computer the chosen report's parameters and what to do with it are the right panel's (shared/board-side).
  const params = metadata ? (
    <div className={slot ? "flex flex-col gap-4" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"}>
      {metadata.params.map((param) => (
        <ParamField
          key={param.key}
          param={param}
          values={values}
          onChange={(key, value) => setValues((prev) => ({ ...prev, [key]: value }))}
          label={label}
        />
      ))}
    </div>
  ) : null;
  // A platform report (features/reports/platform): no consolidated run, Excel or schedule.
  const own =
    selected && isPlatformReport(selected.key) ? "[&>:nth-child(2)]:hidden [&>:nth-child(3)]:hidden [&>:nth-child(5)]:hidden" : "";
  const actions = (
    <div className={cn(slot ? "flex flex-col gap-2 [&>button]:w-full" : "flex flex-wrap gap-2", own)}>
      <Button size="sm" disabled={running} leadingIcon={<Play />} onClick={() => run(false)}>
        {t("reports.action.run")}
      </Button>
      {/* The consolidated run is a separate button rather than a
          mode, because it answers a different question and a toggle
          somebody left on would silently change what the numbers mean. */}
      <Button
        size="sm"
        variant="outline"
        className="border-accent-border text-accent hover:bg-accent-soft"
        disabled={running}
        leadingIcon={<Building2 />}
        title={t("reports.hint.consolidated")}
        onClick={() => run(true)}
      >
        {t("reports.action.run_consolidated")}
      </Button>
      <Button size="sm" variant="outline" disabled={!result} leadingIcon={<FileSpreadsheet />} onClick={() => download("xlsx")}>
        {t("reports.action.export_xlsx")}
      </Button>
      <Button size="sm" variant="outline" disabled={!result} leadingIcon={<Download />} onClick={() => download("csv")}>
        {t("reports.action.export_csv")}
      </Button>
      <Button size="sm" variant="outline" leadingIcon={<CalendarClock />} onClick={() => setScheduleOpen(true)}>
        {t("reports.action.schedule")}
      </Button>
    </div>
  );
  return (
    <div className="space-y-6">
      {slot && selected ? (
        <BoardSide title={label(selected.titles, selected.key)} sub={t("reports.side.sub")}>
          {params}
          {actions}
        </BoardSide>
      ) : null}
      <PageHeader
        icon={<BarChart3 className="w-7 h-7 text-accent" />}
        title={t("reports.view.title")}
        subtitle={t("reports.view.subtitle")}
        actions={selected && !slot ? actions : undefined}
      />
      <LiveCards />

      {failure && (
        <Alert variant="danger" live dismissible onDismiss={() => setFailure("")}>
          {failure}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" live dismissible onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* The list, grouped by app. The grouping is the app gate made
            visible: a section for an app this organisation does not have
            simply is not here. */}
        <Card asChild padding="sm" className="lg:col-span-1 h-max">
          <aside>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-subtle mb-3">{t("reports.section.reports")}</h2>
            {!hasReports ? (
              <EmptyState title={t("reports.message.no_reports")} className="py-6" />
            ) : (
              <div className="space-y-4">
                {groups.map((group) => (
                  <div key={group.app}>
                    <p className="text-xs font-bold uppercase tracking-wide text-muted mb-1">
                      {APP_NAME_KEYS[group.app] ? t(APP_NAME_KEYS[group.app]) : group.app}
                    </p>
                    <ul className="space-y-1">
                      {group.reports.map((report) => (
                        <li key={report.key}>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-pressed={selected?.key === report.key}
                            onClick={() => choose(report)}
                            className={`w-full justify-start font-normal ${
                              selected?.key === report.key ? "bg-accent-soft text-accent font-semibold" : ""
                            }`}
                          >
                            {label(report.titles, report.key)}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </Card>

        <section className="lg:col-span-3 space-y-6">
          {!selected && <EmptyState title={t("reports.message.select")} className="py-10" />}

          {metadata && metadata.params.length > 0 && !slot && (
            <Card padding="sm">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-subtle mb-3">{t("reports.section.parameters")}</h2>
              {params}
            </Card>
          )}

          {running && (
            <div className="space-y-3 py-4" role="status" aria-live="polite" aria-busy="true">
              <span className="sr-only">{t("reports.message.running")}</span>
              {Array.from({ length: 4 }, (_, row) => (
                <div key={row} className="flex items-center gap-3">
                  <Skeleton variant="circle" className="size-4 shrink-0" />
                  <Skeleton className="h-4 flex-1" />
                  <Skeleton className="h-4 w-24 shrink-0" />
                </div>
              ))}
            </div>
          )}

          {result && displayed && !running && (
            <>
              {result.notes?.map((note, index) => (
                <Alert key={index} variant={note.level === "warning" ? "warning" : "info"}>
                  {note.message}
                </Alert>
              ))}

              {chart && (
                <Card padding="sm">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-subtle mb-3">{t("reports.section.chart")}</h2>
                  <div className="h-72">
                    <ReportChart
                      data={chart.data}
                      series={chart.series.map((series) => ({ key: series.key, name: label(series.titles, series.key) }))}
                      colours={SERIES_COLOURS}
                    />
                  </div>
                </Card>
              )}

              {consolidated && (
                <div className="flex flex-wrap items-center gap-3">
                  <Badge variant="outline" tone="accent" icon={<Building2 />}>
                    {t("reports.badge.consolidated")}
                  </Badge>
                  <Checkbox
                    checked={byCompany}
                    onCheckedChange={(checked) => setByCompany(checked === true)}
                    label={<span className="text-xs text-muted">{t("reports.toggle.by_company")}</span>}
                  />
                </div>
              )}

              <ResultTable
                result={displayed}
                title={title}
                label={label}
                totalLabel={t("reports.field.total")}
                rowsLabel={t("reports.field.rows")}
                emptyLabel={t("reports.message.empty")}
                locale={locale}
              />
            </>
          )}

          <SchedulesCard
            schedules={schedules}
            deliveryConfigured={deliveryConfigured}
            onRemove={removeSchedule}
            onAdd={() => setScheduleOpen(true)}
            canAdd={Boolean(selected) && !own}
            label={label}
          />
        </section>
      </div>

      {scheduleOpen && selected && (
        <ScheduleModal
          reportKey={selected.key}
          reportTitle={label(selected.titles, selected.key)}
          values={values}
          onClose={() => setScheduleOpen(false)}
          onSaved={async () => {
            setScheduleOpen(false);
            setNotice(t("reports.message.schedule_saved"));
            await reloadSchedules();
          }}
        />
      )}
    </div>
  );
}

// Five theme hues that stay distinguishable in the order they are handed out,
// which matters because a report decides its own series. Recharts takes a CSS
// variable as a stroke or fill, so the chart follows the theme like the table.
const SERIES_COLOURS = [
  "var(--gerege-blue)",
  "var(--gerege-info-fg)",
  "var(--gerege-success)",
  "var(--gerege-warning)",
  "var(--gerege-danger)",
];
// The chart already stops at 60 points; the table had no ceiling, and a report
// that answers with tens of thousands of rows froze the tab drawing them. The
// export carries the rest.
const RENDERED_ROWS = 500;

/** defaultsFor seeds the form. Dates are left blank so the server's own
 *  default window applies — every report declares its own, and guessing one
 *  here would override it. */
function defaultsFor(meta: ReportMetadata): Record<string, string> {
  const values: Record<string, string> = {};
  for (const param of meta.params) {
    if (param.kind === "select" && typeof param.default === "string") {
      values[param.key] = param.default;
    }
    if (param.kind === "bool" && typeof param.default === "boolean") {
      values[param.key] = String(param.default);
    }
  }
  return values;
}

/** mergeOrganisations folds a consolidated result back into one set of figures.
 *
 *  Every row keyed by the same category is summed across organisations, and the
 *  organisation column is dropped. Text columns other than the category are
 *  dropped too rather than being picked arbitrarily from one company's row —
 *  showing one organisation's label above another's numbers is worse than
 *  showing none. */
function mergeOrganisations(result: ReportResult): ReportResult {
  const columns = result.columns.filter((column) => column.key !== "__organisation");
  const category = columns.find((column) => column.chart === "category");
  if (!category) {
    return { ...result, columns };
  }

  const grouped = new Map<string, Record<string, unknown>>();
  for (const row of result.rows) {
    const key = String(row[category.key] ?? "");
    const existing = grouped.get(key);
    if (!existing) {
      const copy: Record<string, unknown> = { [category.key]: row[category.key] };
      for (const column of columns) {
        if (isNumeric(column)) copy[column.key] = Number(row[column.key] ?? 0);
      }
      grouped.set(key, copy);
      continue;
    }
    for (const column of columns) {
      if (isNumeric(column)) {
        existing[column.key] = Number(existing[column.key] ?? 0) + Number(row[column.key] ?? 0);
      }
    }
  }

  return { ...result, columns, rows: Array.from(grouped.values()) };
}

/** chartShape decides whether a result can be drawn, using the hints the report
 *  declared: exactly one category column and at least one value column. Nothing
 *  else is guessed — a report that does not say how it should be charted is
 *  shown as a table, which is the honest outcome. */
function chartShape(result: ReportResult | null | undefined) {
  if (!result || result.rows.length === 0) return null;

  const category = result.columns.find((column) => column.chart === "category");
  const series = result.columns.filter((column) => column.chart === "value");
  if (!category || series.length === 0) return null;

  const data = result.rows.slice(0, 60).map((row) => {
    const point: Record<string, unknown> = { __category: formatCell(row[category.key], category, "mn") };
    for (const column of series) {
      point[column.key] = Number(row[column.key] ?? 0);
    }
    return point;
  });
  return { data, series };
}

function ResultTable({
  result,
  title,
  label,
  totalLabel,
  rowsLabel,
  emptyLabel,
  locale,
}: {
  result: ReportResult;
  title: string;
  label: (titles: Record<string, string> | undefined, fallback: string) => string;
  totalLabel: string;
  rowsLabel: string;
  emptyLabel: string;
  locale: string;
}) {
  const { t } = useI18n();
  if (result.rows.length === 0) {
    return <EmptyState title={emptyLabel} className="py-10" />;
  }

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="px-4 py-3 border-b border-line flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <span className="text-xs text-subtle">
          {result.rows.length} {rowsLabel}
        </span>
      </div>
      <Table containerClassName="rounded-none border-0">
        <TableHeader>
          <TableRow>
            {result.columns.map((column) => (
              <TableHead key={column.key} align={isNumeric(column) ? "right" : "left"}>
                {label(column.titles, column.key)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.rows.slice(0, RENDERED_ROWS).map((row, index) => (
            <TableRow key={index}>
              {result.columns.map((column) => (
                <TableCell key={column.key} align={isNumeric(column) ? "right" : "left"}>
                  {formatCell(row[column.key], column, locale)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
        {result.totals && Object.keys(result.totals).length > 0 && (
          <TableFooter>
            <TableRow>
              {result.columns.map((column, index) => (
                <TableCell key={column.key} align={isNumeric(column) ? "right" : "left"} className="font-semibold">
                  {index === 0 ? totalLabel : column.total ? formatCell(result.totals?.[column.key], column, locale) : ""}
                </TableCell>
              ))}
            </TableRow>
          </TableFooter>
        )}
      </Table>
      {result.rows.length > RENDERED_ROWS && (
        <p className="border-t border-line px-4 py-2 text-xs text-muted" role="status">
          {t("reports.message.truncated", { shown: RENDERED_ROWS, total: result.rows.length })}
        </p>
      )}
    </Card>
  );
}

function SchedulesCard({
  schedules,
  deliveryConfigured,
  onRemove,
  onAdd,
  canAdd,
  label,
}: {
  schedules: ReportSchedule[];
  deliveryConfigured: boolean;
  onRemove: (id: string) => void;
  onAdd: () => void;
  canAdd: boolean;
  label: (titles: Record<string, string> | undefined, fallback: string) => string;
}) {
  const { t } = useI18n();

  return (
    <Card padding="sm">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-subtle">{t("reports.section.schedules")}</h2>
        {canAdd && (
          <Button variant="link" size="sm" leadingIcon={<Plus />} onClick={onAdd}>
            {t("reports.action.new_schedule")}
          </Button>
        )}
      </div>

      {/* Said once, where it matters: a schedule created on a deployment with
          no mail transport looks active and delivers nothing. */}
      {!deliveryConfigured && schedules.length > 0 && (
        <Alert variant="warning" className="mb-3">
          {t("reports.message.delivery_off")}
        </Alert>
      )}

      {schedules.length === 0 ? (
        <p className="text-sm text-muted">{t("reports.message.no_schedules")}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("reports.field.report")}</TableHead>
              <TableHead>{t("reports.field.cron")}</TableHead>
              <TableHead>{t("reports.field.recipients")}</TableHead>
              <TableHead>{t("reports.field.last_run")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {schedules.map((schedule) => (
              <TableRow key={schedule.id}>
                <TableCell>{schedule.name || label(schedule.titles, schedule.report_key)}</TableCell>
                <TableCell className="font-mono text-xs text-muted">{schedule.cron}</TableCell>
                <TableCell className="text-muted">{schedule.recipients.join(", ")}</TableCell>
                <TableCell className="text-xs">
                  {schedule.last_run_at ? (
                    <span
                      className={schedule.last_status === "FAILED" ? "text-danger" : "text-muted"}
                      title={schedule.last_error || undefined}
                    >
                      {formatMoment(schedule.last_run_at)}
                      {schedule.last_status === "FAILED" ? " ⚠" : ""}
                    </span>
                  ) : (
                    <span className="text-subtle">—</span>
                  )}
                </TableCell>
                <TableCell className="text-end">
                  <IconButton
                    size="sm"
                    className="text-subtle hover:text-danger"
                    aria-label={t("base.action.delete")}
                    icon={<Trash2 />}
                    onClick={() => onRemove(schedule.id)}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}

function isNumeric(column: ReportColumn): boolean {
  return column.kind === "number" || column.kind === "money" || column.kind === "percent";
}

/** formatCell renders one value the way its column declared it. The server
 *  sends numbers as numbers and dates as ISO strings; the shaping is done here
 *  so the same Result can be a table, a chart and an export without three
 *  disagreeing ideas of what a money column looks like. */
function formatCell(value: unknown, column: ReportColumn, locale: string): string {
  if (value === null || value === undefined || value === "") return "—";

  switch (column.kind) {
    case "money":
      return formatMoney(Number(value));
    case "number":
      return Number(value).toLocaleString(locale === "en" ? "en-US" : "mn-MN");
    case "percent":
      return `${(Number(value) * 100).toFixed(1)}%`;
    case "month":
      return String(value).slice(0, 7);
    case "date":
      return String(value).slice(0, 10);
    default:
      return String(value);
  }
}
