"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { MonitorHead, MonitorNotice } from "@/portals/admin/monitor/parts";
import { cp, type DwhAnswer } from "@/portals/admin/console/api";
import { describeError, errorStatus } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

/**
 * Ask the warehouse in words. The answer carries the SQL the model wrote, so
 * the operator sees what was counted rather than trusting a sentence.
 */
export default function Ask() {
  const { t } = useI18n();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<DwhAnswer | null>(null);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(event: React.FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    setBusy(true);
    try {
      setAnswer(await cp.dwhAsk(question));
      setFailure("");
    } catch (error) {
      setAnswer(null);
      // 503 is this deployment having no model to ask (dwh/ask.go), which the
      // operator can fix — not the generic "try again later".
      setFailure(errorStatus(error) === 503 ? t("cp.dwh.no_ai") : describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  // The keys of the first row are the query's columns, in its order.
  const columns = answer?.rows[0] ? Object.keys(answer.rows[0]) : [];

  return (
    <div className="flex w-full flex-col gap-5">
      <MonitorHead title={t("cp.dwh.ai")} hint={t("cp.dwh.ai_hint")} />
      <form onSubmit={ask} className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
        <label htmlFor="dwh-question" className="text-sm font-semibold text-foreground">
          {t("cp.dwh.question")}
        </label>
        <textarea
          id="dwh-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          rows={3}
          maxLength={2000}
          placeholder={t("cp.dwh.placeholder")}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void ask(event);
          }}
          className="w-full rounded-lg border border-line bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div>
          <Button type="submit" loading={busy} leadingIcon={<Sparkles />}>
            {t("cp.dwh.ask")}
          </Button>
        </div>
      </form>
      <MonitorNotice failure={failure} />
      {answer && (
        <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-card p-5" aria-live="polite">
          <p className="text-sm text-foreground">{answer.explanation}</p>
          {answer.sql && (
            <pre className="whitespace-pre-wrap break-words rounded-lg bg-background-muted p-3 font-mono text-xs text-foreground">
              {answer.sql}
            </pre>
          )}
          {answer.sql && answer.rows.length === 0 && <p className="text-sm text-muted">{t("cp.dwh.no_rows")}</p>}
          {columns.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => (
                    <TableHead key={column}>{column}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {answer.rows.map((row, index) => (
                  <TableRow key={index}>
                    {columns.map((column) => (
                      <TableCell key={column} className="tabular-nums">
                        {cell(row[column])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
      )}
    </div>
  );
}

function cell(value: unknown): string {
  if (value === null || value === undefined) return "—";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
