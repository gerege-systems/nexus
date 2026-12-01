"use client";

/**
 * Review queue — what publishers submitted, oldest first, and the decision
 * that ends the wait; and the publishers a reviewer vouches for.
 *
 * Only the organisation that runs the store reviews (modules/appstore in
 * appstore-gerege-nexus); anybody else gets a 403 and LoadFailed says why.
 */

import { useState } from "react";
import { useResource } from "@/shared/hooks/use-resource";
import { BadgeCheck, Check, ListChecks, Users, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api, type Publisher, type QueuedVersion, type ReviewEvent } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { ReadOnlyNote, useAccess } from "@/shell/permissions";
import { PageHeader } from "@/shell/page-header";
import { LoadFailed, loadFailure, Loading, StatusBadge, type LoadFailure } from "../shared";

type Tab = "queue" | "publishers";

export default function ReviewQueuePage() {
  const { t } = useI18n();
  const { allowed: canDecide } = useAccess("review.decide");
  const [tab, setTab] = useState<Tab>("queue");
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [error, setError] = useState("");
  const {
    data,
    loading,
    reload: load,
  } = useResource<{ queue: QueuedVersion[]; publishers: Publisher[] }>(
    async () => {
      setFailure(null);
      const [q, p] = await Promise.all([api.getReviewQueue(), api.getReviewPublishers()]);
      return { queue: q || [], publishers: p || [] };
    },
    { initial: { queue: [], publishers: [] }, onError: (err) => setFailure(loadFailure(err, t)) },
  );
  const { queue, publishers } = data;

  async function verify(p: Publisher) {
    setError("");
    try {
      await api.verifyPublisher(p.id, !p.verified);
      await load();
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={<ListChecks className="w-5 h-5" />} title={t("appstore.review.title")} subtitle={t("appstore.review.subtitle")} />
      {!canDecide && !failure && <ReadOnlyNote permission="review.decide" />}
      {error && (
        <Alert variant="danger" live>
          {error}
        </Alert>
      )}

      {loading ? (
        <Loading />
      ) : failure ? (
        <LoadFailed failure={failure} onRetry={() => void load()} />
      ) : (
        <>
          <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
            <TabsList>
              <TabsTrigger value="queue">
                {t("appstore.review.tab_queue")} ({queue.length})
              </TabsTrigger>
              <TabsTrigger value="publishers">
                {t("appstore.review.tab_publishers")} ({publishers.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {tab === "queue" ? (
            queue.length === 0 ? (
              <EmptyState icon={<ListChecks className="w-9 h-9 mx-auto" />} title={t("appstore.review.empty")} />
            ) : (
              <div className="space-y-3">
                {queue.map((v) => (
                  <QueuedCard key={v.id} version={v} canDecide={canDecide} onDecided={load} />
                ))}
              </div>
            )
          ) : publishers.length === 0 ? (
            <EmptyState icon={<Users className="w-9 h-9 mx-auto" />} title={t("appstore.review.no_publishers")} />
          ) : (
            <Card padding="none">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("base.field.name")}</TableHead>
                    <TableHead>{t("appstore.publisher.handle")}</TableHead>
                    <TableHead>{t("base.field.status")}</TableHead>
                    <TableHead>{t("appstore.publisher.contact")}</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {publishers.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="font-mono text-xs">{p.slug}</TableCell>
                      <TableCell>
                        <Badge tone={p.verified ? "success" : "neutral"}>
                          {p.verified ? t("appstore.verified") : t("appstore.unverified")}
                        </Badge>
                      </TableCell>
                      <TableCell>{p.contact_email || "—"}</TableCell>
                      <TableCell className="text-end">
                        {canDecide && (
                          <Button variant="ghost" size="sm" leadingIcon={<BadgeCheck />} onClick={() => void verify(p)}>
                            {p.verified ? t("appstore.review.unverify") : t("appstore.review.verify")}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function QueuedCard({ version: v, canDecide, onDecided }: { version: QueuedVersion; canDecide: boolean; onDecided: () => Promise<void> }) {
  const { t } = useI18n();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"" | "publish" | "reject">("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState<ReviewEvent[] | null>(null);

  async function decide(action: "publish" | "reject") {
    // A rejection without a reason is one the publisher cannot act on.
    if (action === "reject" && !note.trim()) {
      setError(t("appstore.review.note_required"));
      return;
    }
    setBusy(action);
    setError("");
    try {
      await api.decideVersion(v.id, action, note.trim());
      await onDecided();
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    } finally {
      setBusy("");
    }
  }

  return (
    <Card padding="none" className="p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="font-semibold text-foreground flex flex-wrap items-center gap-2">
            {v.app?.name || v.app_id}
            <span className="font-mono text-sm text-muted">v{v.version}</span>
            <Badge tone="neutral">{v.channel}</Badge>
          </h3>
          <p className="text-xs font-mono text-muted break-all">{v.app_id}</p>
          <p className="text-xs text-muted">
            {t("appstore.review.meta", {
              publisher: v.app?.publisher_name || "—",
              by: v.submitted_by || "—",
              at: formatMoment(v.created_at),
              platform: v.min_platform || "—",
            })}
          </p>
          {v.app?.description && <p className="text-sm text-muted">{v.app.description}</p>}
        </div>
        <StatusBadge status={v.status} />
      </div>

      <details className="rounded-md border border-border p-2">
        <summary className="cursor-pointer text-sm font-medium">{t("appstore.review.manifest")}</summary>
        <pre className="mt-2 max-h-80 overflow-auto text-xs">{JSON.stringify(v.manifest, null, 2)}</pre>
      </details>
      <details
        className="rounded-md border border-border p-2"
        onToggle={(e) => {
          if ((e.currentTarget as HTMLDetailsElement).open && !history) {
            api
              .getReviewHistory(v.id)
              .then((rows) => setHistory(rows || []))
              .catch(() => setHistory([]));
          }
        }}
      >
        <summary className="cursor-pointer text-sm font-medium">{t("appstore.review.history")}</summary>
        {!history ? null : history.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("appstore.review.no_history")}</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {history.map((e, i) => (
              <li key={i}>
                {formatMoment(e.created_at)} · {e.action} · {e.actor}
                {e.note ? ` — ${e.note}` : ""}
              </li>
            ))}
          </ul>
        )}
      </details>

      {canDecide && (
        <>
          {error && (
            <Alert variant="danger" live>
              {error}
            </Alert>
          )}
          <Textarea
            rows={2}
            value={note}
            placeholder={t("appstore.review.note_placeholder")}
            aria-label={t("appstore.field.note")}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button leadingIcon={<Check />} loading={busy === "publish"} disabled={busy !== ""} onClick={() => void decide("publish")}>
              {t("appstore.review.publish")}
            </Button>
            <Button
              variant="destructive"
              leadingIcon={<X />}
              loading={busy === "reject"}
              disabled={busy !== ""}
              onClick={() => void decide("reject")}
            >
              {t("appstore.review.reject")}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
