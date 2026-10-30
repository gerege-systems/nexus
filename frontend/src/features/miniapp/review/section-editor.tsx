"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { Dispatch, ReactNode } from "react";
import { Badge, Card, IconButton, Input, Select, SelectContent, SelectItem, SelectTrigger, cn } from "@gerege-systems/ui";
import { ArrowDown, ArrowUp, Trash2, X } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { CATEGORIES, type DevApp } from "@/features/miniapp/api/miniapp";
import type { LayoutSection } from "@/features/miniapp/api/miniapp-console";
import {
  GRID_COLUMNS,
  MAX_SECTION_ITEMS,
  MAX_TITLE,
  acceptsSoon,
  choicesFor,
  unpublishedItems,
  type IssueTarget,
  type LayoutAction,
} from "../layout-editor";
import { BannerList, SoonList } from "./sub-list-editors";

/**
 * One section of a draft: its id and title, what its type needs (a grid's
 * columns, a category's category and limit), and its items in order — apps
 * by slug, category codes, a banner section's pictures, and the «soon» tiles
 * of a featured, grid or category section — with the issues the module (or
 * the editor's own check) found, each under the field or item it is about.
 */
export function SectionEditor({
  section,
  index,
  count,
  published,
  issues,
  editable,
  dispatch,
}: {
  section: LayoutSection;
  index: number;
  count: number;
  published: readonly DevApp[];
  issues: readonly IssueTarget[];
  editable: boolean;
  dispatch: Dispatch<LayoutAction>;
}) {
  const { t } = useI18n();
  const items = section.items ?? [];
  const issue = (field: string, item: number | null = null, sub: string | null = null) =>
    issues
      .filter((i) => i.field === field && i.item === item && i.sub === sub)
      .map((i) => i.message)
      .join(" · ") || undefined;
  const general = issues.filter((i) => i.field === null || i.field === "type").map((i) => i.message);
  const stale = new Set(unpublishedItems(section, published));
  const choices = choicesFor(section, published);
  const nameOf = (value: string) =>
    section.type === "categories" ? t(`miniapp.category.${value}`) : (published.find((a) => a.slug === value)?.name ?? value);
  const label = section.title?.trim() || t(`miniapp.layout.type_${section.type}`);

  return (
    <Card
      padding="md"
      className={cn("space-y-3", issues.length > 0 && "border-danger")}
      aria-label={t("miniapp.layout.section_label", { n: index + 1, name: label })}
      role="group"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="tabular text-xs text-muted">{index + 1}.</span>
        <Badge variant="subtle" tone="accent">
          {t(`miniapp.layout.type_${section.type}`)}
        </Badge>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{label}</span>
        {editable ? (
          <span className="flex shrink-0 gap-1">
            <IconButton
              variant="ghost"
              size="sm"
              icon={<ArrowUp aria-hidden />}
              aria-label={t("miniapp.layout.move_up", { name: label })}
              disabled={index === 0}
              onClick={() => dispatch({ type: "move", index, delta: -1 })}
            />
            <IconButton
              variant="ghost"
              size="sm"
              icon={<ArrowDown aria-hidden />}
              aria-label={t("miniapp.layout.move_down", { name: label })}
              disabled={index === count - 1}
              onClick={() => dispatch({ type: "move", index, delta: 1 })}
            />
            <IconButton
              variant="ghost"
              size="sm"
              icon={<Trash2 aria-hidden />}
              aria-label={t("miniapp.layout.remove_section", { name: label })}
              onClick={() => dispatch({ type: "remove", index })}
            />
          </span>
        ) : null}
      </div>
      {general.length > 0 ? <p className="text-xs text-danger">{general.join(" · ")}</p> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label={t("miniapp.layout.title_field")}
          size="sm"
          maxLength={MAX_TITLE}
          placeholder={section.type === "category" ? t(`miniapp.category.${section.category ?? "services"}`) : undefined}
          value={section.title ?? ""}
          error={issue("title")}
          disabled={!editable}
          onChange={(event) => dispatch({ type: "patch", index, patch: { title: event.target.value } })}
        />
        <Input
          label={t("miniapp.layout.id_field")}
          size="sm"
          className="[&_input]:font-mono"
          maxLength={40}
          value={section.id}
          error={issue("id")}
          disabled={!editable}
          onChange={(event) => dispatch({ type: "patch", index, patch: { id: event.target.value.toLowerCase() } })}
        />
        {section.type === "grid" ? (
          <Field label={t("miniapp.layout.columns")} error={issue("columns")}>
            <Select
              value={String(section.columns ?? 4)}
              onValueChange={(value) => dispatch({ type: "patch", index, patch: { columns: Number(value) } })}
              disabled={!editable}
            >
              <SelectTrigger size="sm" aria-label={t("miniapp.layout.columns")} />
              <SelectContent>
                {GRID_COLUMNS.map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {section.type === "category" ? (
          <>
            <Field label={t("miniapp.field.category")} error={issue("category")}>
              <Select
                value={section.category ?? ""}
                onValueChange={(value) => dispatch({ type: "patch", index, patch: { category: value } })}
                disabled={!editable}
              >
                <SelectTrigger size="sm" aria-label={t("miniapp.field.category")} tone={issue("category") ? "error" : "default"} />
                <SelectContent>
                  {CATEGORIES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`miniapp.category.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Input
              label={t("miniapp.layout.limit")}
              size="sm"
              type="number"
              min={0}
              max={MAX_SECTION_ITEMS}
              helperText={t("miniapp.layout.limit_hint")}
              value={String(section.limit ?? 0)}
              error={issue("limit")}
              disabled={!editable}
              onChange={(event) =>
                dispatch({ type: "patch", index, patch: { limit: Math.max(0, Math.trunc(Number(event.target.value) || 0)) } })
              }
            />
          </>
        ) : null}
      </div>

      {section.type === "banner" ? (
        <BannerList section={section} index={index} published={published} issue={issue} editable={editable} dispatch={dispatch} />
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">
            {t(
              section.type === "categories"
                ? "miniapp.layout.items_categories"
                : section.type === "category"
                  ? "miniapp.layout.items_pinned"
                  : "miniapp.layout.items_apps",
            )}
            <span className="ms-2 tabular text-xs text-muted">
              {items.length}/{MAX_SECTION_ITEMS}
            </span>
          </p>
          {items.length > 0 ? (
            <ol className="divide-y divide-line rounded-lg border border-line">
              {items.map((value, j) => {
                const problem = issue("items", j);
                return (
                  <li key={value} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <span className="tabular w-5 text-xs text-muted">{j + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-foreground">{nameOf(value)}</span>
                      {section.type !== "categories" ? <span className="block truncate font-mono text-xs text-muted">{value}</span> : null}
                      {problem ? <span className="block text-xs text-danger">{problem}</span> : null}
                    </span>
                    {stale.has(value) ? (
                      <Badge variant="subtle" tone="warning">
                        {t("miniapp.layout.not_published")}
                      </Badge>
                    ) : null}
                    {editable ? (
                      <span className="flex shrink-0 gap-1">
                        <IconButton
                          variant="ghost"
                          size="sm"
                          icon={<ArrowUp aria-hidden />}
                          aria-label={t("miniapp.layout.move_up", { name: nameOf(value) })}
                          disabled={j === 0}
                          onClick={() => dispatch({ type: "moveItem", index, item: j, delta: -1 })}
                        />
                        <IconButton
                          variant="ghost"
                          size="sm"
                          icon={<ArrowDown aria-hidden />}
                          aria-label={t("miniapp.layout.move_down", { name: nameOf(value) })}
                          disabled={j === items.length - 1}
                          onClick={() => dispatch({ type: "moveItem", index, item: j, delta: 1 })}
                        />
                        <IconButton
                          variant="ghost"
                          size="sm"
                          icon={<X aria-hidden />}
                          aria-label={t("miniapp.layout.remove_item", { name: nameOf(value) })}
                          onClick={() => dispatch({ type: "removeItem", index, item: j })}
                        />
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          ) : null}
          {issue("items") ? <p className="text-xs text-danger">{issue("items")}</p> : null}
          {editable && items.length < MAX_SECTION_ITEMS ? (
            choices.length > 0 ? (
              <Select value="" onValueChange={(value) => value && dispatch({ type: "addItem", index, value })}>
                <SelectTrigger
                  size="sm"
                  placeholder={t(section.type === "categories" ? "miniapp.layout.add_category" : "miniapp.layout.add_app")}
                />
                <SelectContent>
                  {choices.map((value) => (
                    <SelectItem key={value} value={value}>
                      {section.type === "categories" ? nameOf(value) : `${nameOf(value)} · ${value}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-xs text-muted">{t("miniapp.layout.no_choices")}</p>
            )
          ) : null}
        </div>
      )}
      {acceptsSoon(section.type) ? (
        <SoonList section={section} index={index} issue={issue} editable={editable} dispatch={dispatch} />
      ) : null}
    </Card>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-foreground">{label}</p>
      {children}
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}
