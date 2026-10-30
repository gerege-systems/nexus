"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useMemo, useReducer, useState } from "react";
import { Alert, Badge, Button, Card, EmptyState, Textarea, toast } from "@gerege-systems/ui";
import { LayoutTemplate, Plus, Rocket, Save, Trash2 } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatMoment } from "@/shared/datetime";
import type { DevApp, Issue } from "@/features/miniapp/api/miniapp";
import { SECTION_TYPES, miniappConsoleApi, type Layout } from "@/features/miniapp/api/miniapp-console";
import { IssueList } from "../parts";
import { ConfirmSheet } from "../sheets";
import { describeMiniappError, issuesOf } from "../form";
import {
  MAX_NOTE,
  MAX_SECTIONS,
  layoutLevelIssues,
  layoutReducer,
  localIssues,
  sameSections,
  sectionIssues,
  toPayload,
  unpublishedItems,
} from "../layout-editor";
import { SectionEditor } from "./section-editor";
import { LayoutPreview } from "./layout-preview";

export const LAYOUT_TONE = { draft: "info", published: "success", archived: "neutral" } as const;

/**
 * One version of the home screen. A draft is edited here — sections added,
 * ordered, filled — and saved, then published; anything else is shown as it
 * was, read-only. Issues come from two places and are drawn the same way: the
 * editor's own check of what the module would refuse on save, and whatever
 * the module did refuse (on save, or on publish, where it also checks every
 * slug against the published apps).
 */
export function LayoutDraft({
  layout,
  published,
  manage,
  onSaved,
  onPublished,
  onDeleted,
}: {
  layout: Layout;
  published: readonly DevApp[];
  manage: boolean;
  onSaved: (layout: Layout) => void;
  onPublished: (layout: Layout) => void;
  onDeleted: (layout: Layout) => void;
}) {
  const { t } = useI18n();
  const editable = manage && layout.status === "draft";
  const [sections, dispatch] = useReducer(layoutReducer, layout.sections ?? [], (initial) =>
    layoutReducer([], { type: "replace", sections: initial }),
  );
  const [note, setNote] = useState(layout.note ?? "");
  const [serverIssues, setServerIssues] = useState<Issue[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<"publish" | "delete" | null>(null);

  const dirty = !sameSections(sections, layout.sections ?? []) || note.trim() !== (layout.note ?? "");
  const local = useMemo(() => (editable ? localIssues(sections, t) : []), [editable, sections, t]);
  // The server's issues describe what was sent; once the sections change they may not apply, so the live check wins.
  const issues = dirty ? local : [...local, ...serverIssues];
  const stale = sections.some((s) => unpublishedItems(s, published).length > 0);

  async function save() {
    setSaving(true);
    setError("");
    try {
      const saved = await miniappConsoleApi.updateLayout(layout.id, { sections: toPayload(sections), note: note.trim() });
      setServerIssues([]);
      toast({ variant: "success", title: t("miniapp.layout.saved") });
      onSaved(saved);
    } catch (err) {
      const found = issuesOf(err);
      setServerIssues(found);
      setError(found.length > 0 ? t("miniapp.layout.fix_issues") : describeMiniappError(err, t));
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    try {
      const live = await miniappConsoleApi.publishLayout(layout.id);
      toast({ variant: "success", title: t("miniapp.layout.published", { version: live.version }) });
      onPublished(live);
    } catch (err) {
      const found = issuesOf(err);
      if (found.length === 0) throw err;
      // The refusal is a list of places to fix; it belongs on the sections, not in the sheet.
      setServerIssues(found);
      setError(t("miniapp.layout.publish_refused"));
    }
  }

  async function remove() {
    await miniappConsoleApi.deleteLayout(layout.id);
    toast({ variant: "success", title: t("miniapp.layout.deleted") });
    onDeleted(layout);
  }

  const levelIssues = layoutLevelIssues(issues);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="min-w-0 space-y-4">
        <Card padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground">{t("miniapp.layout.version", { version: layout.version })}</h2>
            <Badge variant="subtle" tone={LAYOUT_TONE[layout.status]} dot>
              {t(`miniapp.layout.status_${layout.status}`)}
            </Badge>
            {dirty ? (
              <Badge variant="outline" tone="warning">
                {t("miniapp.layout.unsaved")}
              </Badge>
            ) : null}
            <span className="ms-auto text-xs text-muted">
              {layout.published_at
                ? t("miniapp.layout.published_at", { date: formatMoment(layout.published_at) })
                : t("miniapp.layout.updated_at", { date: formatMoment(layout.updated_at) })}
            </span>
          </div>
          {editable ? (
            <Textarea
              label={t("miniapp.layout.note")}
              maxLength={MAX_NOTE}
              minRows={2}
              autoResize
              value={note}
              helperText={t("miniapp.layout.note_hint")}
              onChange={(event) => setNote(event.target.value)}
            />
          ) : layout.note ? (
            <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-foreground">{layout.note}</p>
          ) : null}
          {!editable && layout.status === "draft" ? <p className="text-xs text-muted">{t("miniapp.layout.manage_hint")}</p> : null}
          {editable && stale ? <Alert variant="warning">{t("miniapp.layout.stale_hint")}</Alert> : null}
          {error ? (
            <Alert variant="danger" live>
              {error}
            </Alert>
          ) : null}
          {levelIssues.length > 0 ? <IssueList issues={levelIssues} /> : null}
          {editable ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                leadingIcon={<Save aria-hidden />}
                loading={saving}
                disabled={!dirty || local.length > 0}
                onClick={() => void save()}
              >
                {t("miniapp.layout.save")}
              </Button>
              <Button
                variant="outline"
                leadingIcon={<Rocket aria-hidden />}
                disabled={dirty || saving || sections.length === 0}
                onClick={() => setConfirm("publish")}
              >
                {t("miniapp.layout.publish")}
              </Button>
              <Button variant="ghost" leadingIcon={<Trash2 aria-hidden />} disabled={saving} onClick={() => setConfirm("delete")}>
                {t("miniapp.layout.delete")}
              </Button>
              {dirty ? <p className="basis-full text-xs text-muted">{t("miniapp.layout.save_first")}</p> : null}
            </div>
          ) : null}
        </Card>

        {sections.length === 0 ? (
          <EmptyState
            className="rounded-xl border border-line bg-surface py-10"
            icon={<LayoutTemplate />}
            title={t("miniapp.layout.no_sections")}
            description={t("miniapp.layout.no_sections_body")}
          />
        ) : (
          <ol className="space-y-3">
            {sections.map((section, i) => (
              <li key={`${i}-${section.type}`}>
                <SectionEditor
                  section={section}
                  index={i}
                  count={sections.length}
                  published={published}
                  issues={sectionIssues(issues, i)}
                  editable={editable}
                  dispatch={dispatch}
                />
              </li>
            ))}
          </ol>
        )}

        {editable && sections.length < MAX_SECTIONS ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("miniapp.layout.add_section")}>
            {SECTION_TYPES.map((type) => (
              <Button
                key={type}
                variant="outline"
                size="sm"
                leadingIcon={<Plus aria-hidden />}
                onClick={() => dispatch({ type: "add", sectionType: type })}
              >
                {t(`miniapp.layout.type_${type}`)}
              </Button>
            ))}
          </div>
        ) : null}
        {editable ? <p className="text-xs text-muted">{t("miniapp.layout.types_hint")}</p> : null}
      </div>
      <aside className="min-w-0 lg:sticky lg:top-4">
        <LayoutPreview layoutId={layout.id} revision={layout.updated_at} dirty={dirty} />
      </aside>

      <ConfirmSheet
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm === "delete" ? t("miniapp.layout.delete_title") : t("miniapp.layout.publish_title", { version: layout.version })}
        description={confirm === "delete" ? t("miniapp.layout.delete_body") : t("miniapp.layout.publish_body")}
        confirmLabel={confirm === "delete" ? t("miniapp.layout.delete") : t("miniapp.layout.publish")}
        destructive={confirm === "delete"}
        onConfirm={confirm === "delete" ? remove : publish}
      />
    </div>
  );
}
