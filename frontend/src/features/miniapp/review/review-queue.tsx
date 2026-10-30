"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
  toast,
} from "@gerege-systems/ui";
import { Ban, CheckCircle2, Circle, ClipboardCheck, ExternalLink, LayoutTemplate, ThumbsUp, XCircle } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { formatDay, formatMoment } from "@/shared/datetime";
import { miniappApi, type DevApp, type ReviewStatus } from "@/features/miniapp/api/miniapp";
import { PageHeader } from "@/shell/page-header";
import { StackedSheet, appear, useSheetHost, useTabDirection } from "@/shared/motion";
import { AppIcon, MiniappState, ReviewBadge, Row, StatusBadge } from "../parts";
import { NoteSheet } from "../sheets";
import { checklist, describeMiniappError } from "../form";
import { LimitsCard } from "./limits-card";

/** The operator's other screen: the launcher's home-screen layouts. */
export const LAYOUT_PATH = "/apps/miniapp/review/layout";

const FILTERS = ["in_review", "approved", "rejected", "suspended"] as const satisfies readonly ReviewStatus[];
type Filter = (typeof FILTERS)[number];
type Decision = "approve" | "reject" | "suspend";

/**
 * The operator's review queue: every organisation's submissions, waiting ones
 * first. It belongs to one organisation — MINIAPP_OPERATOR_TENANT_ID — and any
 * other gets a 403 it reaches through the same menu; that is drawn as "this is
 * the operator's", not as a fault (MiniappState).
 *
 * An app opens into what the operator is deciding on — where it lives, what it
 * asks for, the developer's checklist — and the three decisions stack over
 * it, each with the words that go with it: a note for an approval if there is
 * one, a reason for a rejection or a suspension always.
 */
export function ReviewQueue() {
  const { t } = useI18n();
  const { can } = useAccess();
  const host = useSheetHost();
  const [filter, setFilter] = useState<Filter>("in_review");
  const [apps, setApps] = useState<DevApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<DevApp | null>(null);
  const request = useRef(0);
  const direction = useTabDirection(FILTERS, filter);

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    try {
      const answer = await miniappApi.reviewList(filter);
      if (id !== request.current) return;
      setApps(answer.apps || []);
      setError(null);
    } catch (err) {
      if (id === request.current) setError(err);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  function decided(updated: DevApp) {
    // Out of this list once decided — it now belongs to another tab.
    setApps((current) =>
      updated.review_status === filter
        ? current.map((app) => (app.id === updated.id ? updated : app))
        : current.filter((app) => app.id !== updated.id),
    );
    setSelected(null);
  }

  // A change that is not a decision (the payment ceiling): the app stays open and in its tab.
  function changed(updated: DevApp) {
    setApps((current) => current.map((app) => (app.id === updated.id ? updated : app)));
    setSelected((current) => (current && current.id === updated.id ? updated : current));
  }

  const header = (
    <PageHeader
      icon={<ClipboardCheck className="size-5" />}
      title={t("miniapp.review.title")}
      subtitle={t("miniapp.review.subtitle")}
      actions={
        <Button variant="outline" asChild>
          <Link href={LAYOUT_PATH}>
            <LayoutTemplate aria-hidden />
            {t("miniapp.layout.open")}
          </Link>
        </Button>
      }
    />
  );

  if (error && apps.length === 0 && !loading) {
    return (
      <div className="space-y-6">
        {header}
        <MiniappState error={error} onRetry={() => void load()} operator />
      </div>
    );
  }

  return (
    <div className="space-y-6" {...host}>
      {header}
      <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
        <TabsList variant="pills" aria-label={t("miniapp.review.filter")}>
          {FILTERS.map((value) => (
            <TabsTrigger key={value} value={value} className="motion-press">
              {t(`miniapp.review_status.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        {error ? (
          <Alert variant="danger" className="mt-4">
            {describeMiniappError(error, t)}
          </Alert>
        ) : null}

        <TabsContent value={filter} key={filter} className="motion-tab mt-4" data-direction={direction}>
          <Card padding="none">
            {loading && apps.length === 0 ? (
              <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : apps.length === 0 ? (
              <EmptyState
                className="py-12"
                icon={<ClipboardCheck />}
                title={filter === "in_review" ? t("miniapp.review.queue_empty") : t("miniapp.review.none")}
              />
            ) : (
              <Table containerClassName="rounded-none border-0">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("miniapp.review.app")}</TableHead>
                    <TableHead>{t("miniapp.review.developer")}</TableHead>
                    <TableHead>{t("miniapp.review.submitted")}</TableHead>
                    <TableHead>{t("miniapp.review.state")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {apps.map((app, i) => {
                    const anim = appear(i % 100);
                    return (
                      <TableRow
                        key={app.id}
                        className={cn("cursor-pointer", anim.className)}
                        style={anim.style}
                        onClick={() => setSelected(app)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <AppIcon name={app.name} iconUrl={app.icon_url} accent={app.accent_color} size={36} />
                            <div className="min-w-0">
                              {/* The row is clickable; the button is the same action for a keyboard and a screen reader. */}
                              <button
                                type="button"
                                className="block truncate text-start font-medium text-foreground hover:underline focus-visible:underline"
                                onClick={() => setSelected(app)}
                              >
                                {app.name}
                              </button>
                              <p className="truncate font-mono text-xs text-muted">{app.slug}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm text-foreground">{app.developer_name || "—"}</p>
                          <p className="text-xs text-muted">{app.developer_email}</p>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted">
                          {app.submitted_at ? formatDay(app.submitted_at) : "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            <ReviewBadge status={app.review_status} />
                            {app.review_status === "approved" ? <StatusBadge status={app.status} /> : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <ReviewSheet
        app={selected}
        canDecide={can("miniapp.manage")}
        onClose={() => setSelected(null)}
        onDecided={decided}
        onChanged={changed}
      />
    </div>
  );
}

/** One submission, as the operator decides on it, and the decisions stacked over it. */
function ReviewSheet({
  app,
  canDecide,
  onClose,
  onDecided,
  onChanged,
}: {
  app: DevApp | null;
  canDecide: boolean;
  onClose: () => void;
  onDecided: (app: DevApp) => void;
  onChanged: (app: DevApp) => void;
}) {
  const { t } = useI18n();
  const [decision, setDecision] = useState<Decision | null>(null);
  // The last app shown, so the sheet keeps its content while it slides out.
  const [shown, setShown] = useState<DevApp | null>(app);
  if (app && app !== shown) setShown(app);

  async function decide(note: string) {
    if (!shown || !decision) return;
    const call = decision === "approve" ? miniappApi.approve : decision === "reject" ? miniappApi.reject : miniappApi.suspend;
    const updated = await call(shown.id, note);
    toast({ variant: "success", title: t(`miniapp.review.${decision}_done`, { name: updated.name }) });
    setDecision(null);
    onDecided(updated);
  }

  const inReview = shown?.review_status === "in_review";
  const items = shown ? checklist(shown) : [];

  return (
    <>
      <StackedSheet
        open={!!app}
        onOpenChange={(open) => !open && onClose()}
        title={
          shown ? (
            <span className="flex items-center gap-3">
              <AppIcon name={shown.name} iconUrl={shown.icon_url} accent={shown.accent_color} size={40} />
              <span className="min-w-0">
                <span className="block truncate">{shown.name}</span>
                <span className="block truncate font-mono text-xs font-normal text-muted">{shown.slug}</span>
              </span>
            </span>
          ) : (
            ""
          )
        }
        description={shown?.subtitle || undefined}
        footer={
          shown && canDecide ? (
            <div className="flex w-full flex-wrap gap-2">
              {inReview ? (
                <>
                  <Button variant="outline" className="flex-1" leadingIcon={<XCircle aria-hidden />} onClick={() => setDecision("reject")}>
                    {t("miniapp.review.reject")}
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    leadingIcon={<ThumbsUp aria-hidden />}
                    onClick={() => setDecision("approve")}
                  >
                    {t("miniapp.review.approve")}
                  </Button>
                </>
              ) : null}
              {shown.review_status !== "suspended" ? (
                <Button
                  variant={inReview ? "ghost" : "destructive"}
                  className={inReview ? "w-full" : "flex-1"}
                  leadingIcon={<Ban aria-hidden />}
                  onClick={() => setDecision("suspend")}
                >
                  {t("miniapp.review.suspend")}
                </Button>
              ) : null}
            </div>
          ) : undefined
        }
      >
        {shown ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              <ReviewBadge status={shown.review_status} />
              <StatusBadge status={shown.status} />
            </div>
            {shown.review_note ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-foreground">
                <span className="font-medium">{t("miniapp.review_card.operator_note")}</span> {shown.review_note}
              </p>
            ) : null}
            <dl className="divide-y divide-line rounded-lg border border-line text-sm">
              <Row label={t("miniapp.review.developer")}>
                {shown.developer_name || "—"}
                {shown.developer_email ? <span className="block text-xs font-normal text-muted">{shown.developer_email}</span> : null}
              </Row>
              <Row label={t("miniapp.field.category")}>{t(`miniapp.category.${shown.category}`)}</Row>
              <Row label={t("miniapp.field.entry_url")}>
                <span className="font-mono text-xs">{shown.entry_url}</span>
              </Row>
              <Row label={t("miniapp.field.allowed_origins")}>
                <span className="font-mono text-xs">{shown.allowed_origins.join(", ")}</span>
              </Row>
              <Row label={t("miniapp.field.scopes")}>
                <span className="font-mono text-xs">{shown.scopes.join(", ")}</span>
              </Row>
              <Row label={t("miniapp.field.channels")}>{shown.channels.map((channel) => t(`miniapp.channel.${channel}`)).join(", ")}</Row>
              {shown.external_urls.length > 0 ? (
                <Row label={t("miniapp.field.external_urls")}>
                  <span className="font-mono text-xs">{shown.external_urls.join(", ")}</span>
                </Row>
              ) : null}
              <Row label={t("miniapp.review.manifest")}>
                {shown.manifest_checked_at
                  ? t("miniapp.manifest.checked", { version: shown.manifest_version || "—", date: formatMoment(shown.manifest_checked_at) })
                  : t("miniapp.manifest.not_checked")}
              </Row>
              {shown.webhook_url ? (
                <Row label={t("miniapp.field.webhook_url")}>
                  <span className="font-mono text-xs">{shown.webhook_url}</span>
                </Row>
              ) : null}
              <Row label={t("miniapp.review.organisation")}>
                <span className="font-mono text-xs">{shown.tenant_id || "—"}</span>
              </Row>
              <Row label={t("miniapp.review.submitted")}>{shown.submitted_at ? formatMoment(shown.submitted_at) : "—"}</Row>
            </dl>
            <div className="flex flex-wrap gap-2 text-sm">
              {[
                ["privacy_url", shown.privacy_url],
                ["terms_url", shown.terms_url],
                ["support_url", shown.support_url],
              ].map(([field, href]) =>
                href ? (
                  <a
                    key={field}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs hover:bg-surface-hover"
                  >
                    {t(`miniapp.field.${field}`)}
                    <ExternalLink className="size-3" aria-hidden />
                  </a>
                ) : null,
              )}
            </div>
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">{t("miniapp.review.checklist")}</h3>
              <ul className="space-y-1.5 text-sm">
                {items.map((item) => (
                  <li key={item.key} className="flex items-center gap-2">
                    {item.ok ? (
                      <CheckCircle2 className="size-4 text-success" aria-hidden />
                    ) : (
                      <Circle className="size-4 text-danger" aria-hidden />
                    )}
                    <span className={item.ok ? "text-foreground" : "text-danger"}>{t(`miniapp.check.${item.key}`)}</span>
                  </li>
                ))}
              </ul>
            </section>
            <LimitsCard key={shown.id} app={shown} canEdit={canDecide} onChanged={onChanged} />
            {!canDecide ? <p className="text-xs text-muted">{t("miniapp.review.manage_hint")}</p> : null}
          </>
        ) : null}
      </StackedSheet>

      <NoteSheet
        open={!!app && decision !== null}
        onOpenChange={(open) => !open && setDecision(null)}
        title={decision ? t(`miniapp.review.${decision}_title`) : ""}
        description={shown ? `${shown.name} · ${shown.slug}` : undefined}
        label={decision === "approve" ? t("miniapp.review.note_optional") : t("miniapp.review.reason")}
        confirmLabel={decision ? t(`miniapp.review.${decision}`) : ""}
        destructive={decision === "suspend" || decision === "reject"}
        required={decision !== "approve"}
        onConfirm={decide}
      >
        {decision ? <p className="text-sm text-muted">{t(`miniapp.review.${decision}_hint`)}</p> : null}
      </NoteSheet>
    </>
  );
}
