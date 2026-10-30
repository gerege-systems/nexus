"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, EmptyState, Skeleton, cn, toast } from "@gerege-systems/ui";
import { ArrowLeft, CopyPlus, LayoutTemplate, Plus, Undo2 } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { formatMoment } from "@/shared/datetime";
import { miniappApi, type DevApp } from "@/features/miniapp/api/miniapp";
import { miniappConsoleApi, type Layout } from "@/features/miniapp/api/miniapp-console";
import { PageHeader } from "@/shell/page-header";
import { useSheetHost } from "@/shared/motion";
import { MiniappState } from "../parts";
import { ConfirmSheet } from "../sheets";
import { describeMiniappError } from "../form";
import { publishedApps, toPayload } from "../layout-editor";
import { LAYOUT_TONE, LayoutDraft } from "./layout-draft";

const BACK = "/apps/miniapp/review";

/**
 * The launcher's home screen, as versions: the operator drafts one, publishes
 * it (the one before is archived), and rolls back by publishing an archived
 * version again as a new one — so the history only grows, and "what did
 * people see on Tuesday" always has an answer. Like the review queue, it is
 * the operator organisation's (MINIAPP_OPERATOR_TENANT_ID); anybody else gets
 * the 403 drawn as "this is the operator's".
 *
 * With nothing published, every launcher shows the default layout: each
 * category that has an app, its apps by name.
 */
export function LayoutStudio() {
  const { t } = useI18n();
  const { can } = useAccess();
  const host = useSheetHost();
  const manage = can("miniapp.manage");
  const [layouts, setLayouts] = useState<Layout[] | null>(null);
  const [apps, setApps] = useState<DevApp[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [rollback, setRollback] = useState<Layout | null>(null);

  const load = useCallback(async (select?: string) => {
    try {
      const [list, approved] = await Promise.all([miniappConsoleApi.layouts(), miniappApi.reviewList("approved")]);
      const sorted = [...(list.layouts || [])].sort((a, b) => b.version - a.version);
      setLayouts(sorted);
      setApps(approved.apps || []);
      setError(null);
      setSelectedId(
        (current) =>
          select ??
          (current && sorted.some((l) => l.id === current)
            ? current
            : ((sorted.find((l) => l.status === "draft") ?? sorted[0])?.id ?? null)),
      );
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const published = useMemo(() => publishedApps(apps), [apps]);
  const live = layouts?.find((l) => l.status === "published") ?? null;
  const selected = layouts?.find((l) => l.id === selectedId) ?? null;

  async function createDraft(from: Layout | null) {
    setCreating(true);
    try {
      const draft = await miniappConsoleApi.createLayout({
        sections: from ? toPayload(from.sections ?? []) : [],
        note: from ? t("miniapp.layout.copied_from", { version: from.version }) : "",
      });
      toast({ variant: "success", title: t("miniapp.layout.created", { version: draft.version }) });
      await load(draft.id);
    } catch (err) {
      toast({ variant: "danger", title: describeMiniappError(err, t) });
    } finally {
      setCreating(false);
    }
  }

  async function doRollback() {
    if (!rollback) return;
    const again = await miniappConsoleApi.rollbackLayout(rollback.id);
    toast({ variant: "success", title: t("miniapp.layout.rolled_back", { from: rollback.version, version: again.version }) });
    await load(again.id);
  }

  const header = (
    <div className="flex items-start gap-3">
      <Link
        href={BACK}
        aria-label={t("miniapp.layout.back")}
        className="motion-press mt-0.5 inline-grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <ArrowLeft className="size-4" aria-hidden />
      </Link>
      <div className="min-w-0 flex-1">
        <PageHeader
          icon={<LayoutTemplate className="size-5" />}
          title={t("miniapp.layout.title")}
          subtitle={t("miniapp.layout.subtitle")}
          actions={
            manage && layouts ? (
              <Button variant="primary" leadingIcon={<Plus aria-hidden />} loading={creating} onClick={() => void createDraft(live)}>
                {live ? t("miniapp.layout.new_from_live") : t("miniapp.layout.new")}
              </Button>
            ) : null
          }
        />
      </div>
    </div>
  );

  if (error && !layouts) {
    return (
      <div className="space-y-6">
        {header}
        <MiniappState error={error} onRetry={() => void load()} operator feature />
      </div>
    );
  }

  return (
    <div className="space-y-6" {...host}>
      {header}
      {!layouts ? (
        <div className="space-y-3" role="status" aria-label={t("base.message.loading")}>
          <Skeleton variant="card" className="h-24" />
          <Skeleton variant="card" className="h-72" />
        </div>
      ) : layouts.length === 0 ? (
        <EmptyState
          className="motion-appear rounded-xl border border-line bg-surface py-16"
          icon={<LayoutTemplate />}
          title={t("miniapp.layout.empty_title")}
          description={t("miniapp.layout.empty_body")}
          action={
            manage ? (
              <Button variant="primary" leadingIcon={<Plus aria-hidden />} loading={creating} onClick={() => void createDraft(null)}>
                {t("miniapp.layout.new")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {!live ? <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">{t("miniapp.layout.default_live")}</p> : null}
          <Card padding="none">
            <h2 className="border-b border-line px-4 py-3 text-sm font-semibold text-foreground">{t("miniapp.layout.versions")}</h2>
            <ul className="flex gap-2 overflow-x-auto p-3" aria-label={t("miniapp.layout.versions")}>
              {layouts.map((layout) => (
                <li key={layout.id} className="shrink-0">
                  <VersionChip layout={layout} selected={layout.id === selectedId} onSelect={() => setSelectedId(layout.id)} />
                </li>
              ))}
            </ul>
            {selected && manage && selected.status !== "draft" ? (
              <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
                <Button
                  variant="outline"
                  size="sm"
                  leadingIcon={<CopyPlus aria-hidden />}
                  loading={creating}
                  onClick={() => void createDraft(selected)}
                >
                  {t("miniapp.layout.copy_to_draft")}
                </Button>
                {selected.status === "archived" ? (
                  <Button variant="outline" size="sm" leadingIcon={<Undo2 aria-hidden />} onClick={() => setRollback(selected)}>
                    {t("miniapp.layout.rollback")}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </Card>
          {selected ? (
            <LayoutDraft
              key={`${selected.id}:${selected.updated_at}`}
              layout={selected}
              published={published}
              manage={manage}
              onSaved={(saved) => setLayouts((current) => (current || []).map((l) => (l.id === saved.id ? saved : l)))}
              onPublished={(done) => void load(done.id)}
              onDeleted={() => void load(live?.id)}
            />
          ) : null}
        </>
      )}

      <ConfirmSheet
        open={rollback !== null}
        onOpenChange={(open) => !open && setRollback(null)}
        title={t("miniapp.layout.rollback_title", { version: rollback?.version ?? "" })}
        description={t("miniapp.layout.rollback_body")}
        confirmLabel={t("miniapp.layout.rollback")}
        onConfirm={doRollback}
      />
    </div>
  );
}

function VersionChip({ layout, selected, onSelect }: { layout: Layout; selected: boolean; onSelect: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "motion-press flex min-w-36 flex-col items-start gap-1 rounded-lg border px-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2",
        selected ? "border-accent bg-accent-soft" : "border-line hover:bg-surface-hover",
      )}
    >
      <span className="flex items-center gap-2">
        <span className="tabular text-sm font-semibold text-foreground">v{layout.version}</span>
        <Badge variant="subtle" tone={LAYOUT_TONE[layout.status]} dot>
          {t(`miniapp.layout.status_${layout.status}`)}
        </Badge>
      </span>
      <span className="text-xs text-muted">{formatMoment(layout.published_at ?? layout.updated_at)}</span>
      {layout.note ? <span className="line-clamp-1 max-w-48 text-xs text-muted">{layout.note}</span> : null}
    </button>
  );
}
