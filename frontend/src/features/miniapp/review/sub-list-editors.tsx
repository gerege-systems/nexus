"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState, type Dispatch, type ReactNode } from "react";
import { Badge, Button, IconButton, Input, Select, SelectContent, SelectItem, SelectTrigger } from "@gerege-systems/ui";
import { ArrowDown, ArrowUp, ImageOff, Plus, X } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import type { DevApp } from "@/features/miniapp/api/miniapp";
import type { Banner, LayoutSection, SoonItem } from "@/features/miniapp/api/miniapp-console";
import { AppIcon } from "../parts";
import {
  MAX_ASSET_URL,
  MAX_BANNERS,
  MAX_BANNER_SUBTITLE,
  MAX_BANNER_TITLE,
  MAX_SOON,
  MAX_SOON_TITLE,
  bannerChoices,
  bannerLink,
  isAssetUrl,
  type BannerLink,
  type LayoutAction,
} from "../layout-editor";

/** The issue text for a field of item `item` of the section's list, or of the list itself (`sub` null). */
export type SubIssue = (field: string, item: number | null, sub?: string | null) => string | undefined;

const LINKS: readonly BannerLink[] = ["none", "app", "url"];

/**
 * A banner section's pictures, in order: each with its id, picture (https or
 * a /brand/ path, shown as the 2:1 strip the launcher draws), optional title
 * and subtitle, and where a tap leads — nowhere, a published app, or an https
 * page, never two of them.
 */
export function BannerList({
  section,
  index,
  published,
  issue,
  editable,
  dispatch,
}: {
  section: LayoutSection;
  index: number;
  published: readonly DevApp[];
  issue: SubIssue;
  editable: boolean;
  dispatch: Dispatch<LayoutAction>;
}) {
  const { t } = useI18n();
  const banners = section.banners ?? [];
  const live = new Set(published.map((a) => a.slug));
  const nameOf = (slug: string) => published.find((a) => a.slug === slug)?.name ?? slug;
  const choices = bannerChoices(published);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">
        {t("miniapp.layout.banners")}
        <span className="ms-2 tabular text-xs text-muted">
          {banners.length}/{MAX_BANNERS}
        </span>
      </p>
      {banners.length > 0 ? (
        <ol className="divide-y divide-line rounded-lg border border-line">
          {banners.map((banner, j) => {
            const label = banner.title?.trim() || t("miniapp.layout.banner_label", { n: j + 1 });
            const link = bannerLink(banner);
            const patch = (change: Partial<Banner>) => dispatch({ type: "patchBanner", index, item: j, patch: change });
            const app = (banner.app ?? "").trim();
            return (
              <li key={j} className="space-y-3 px-3 py-3" role="group" aria-label={label}>
                <div className="flex items-start gap-3">
                  <span className="tabular w-5 pt-1 text-xs text-muted">{j + 1}</span>
                  <BannerThumb banner={banner} />
                  <span className="min-w-0 flex-1 pt-0.5">
                    <span className="block truncate text-sm text-foreground">{label}</span>
                    <span className="block truncate font-mono text-xs text-muted">{banner.id}</span>
                    {issue("banners", j) ? <span className="block text-xs text-danger">{issue("banners", j)}</span> : null}
                  </span>
                  {app && !live.has(app) ? (
                    <Badge variant="subtle" tone="warning">
                      {t("miniapp.layout.not_published")}
                    </Badge>
                  ) : null}
                  {editable ? (
                    <MoveRemove
                      name={label}
                      first={j === 0}
                      last={j === banners.length - 1}
                      onMove={(delta) => dispatch({ type: "moveSub", index, list: "banners", item: j, delta })}
                      onRemove={() => dispatch({ type: "removeSub", index, list: "banners", item: j })}
                    />
                  ) : null}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label={t("miniapp.layout.banner_image")}
                    size="sm"
                    className="sm:col-span-2 [&_input]:font-mono"
                    maxLength={MAX_ASSET_URL}
                    placeholder="/brand/miniapp/banners/…"
                    helperText={t("miniapp.layout.banner_image_hint")}
                    value={banner.image_url}
                    error={issue("banners", j, "image_url")}
                    disabled={!editable}
                    onChange={(event) => patch({ image_url: event.target.value })}
                  />
                  <Input
                    label={t("miniapp.layout.banner_title")}
                    size="sm"
                    maxLength={MAX_BANNER_TITLE}
                    value={banner.title ?? ""}
                    error={issue("banners", j, "title")}
                    disabled={!editable}
                    onChange={(event) => patch({ title: event.target.value })}
                  />
                  <Input
                    label={t("miniapp.layout.item_id")}
                    size="sm"
                    className="[&_input]:font-mono"
                    maxLength={40}
                    value={banner.id}
                    error={issue("banners", j, "id")}
                    disabled={!editable}
                    onChange={(event) => patch({ id: event.target.value.toLowerCase() })}
                  />
                  <Input
                    label={t("miniapp.layout.banner_subtitle")}
                    size="sm"
                    className="sm:col-span-2"
                    maxLength={MAX_BANNER_SUBTITLE}
                    value={banner.subtitle ?? ""}
                    error={issue("banners", j, "subtitle")}
                    disabled={!editable}
                    onChange={(event) => patch({ subtitle: event.target.value })}
                  />
                  <Field label={t("miniapp.layout.banner_link")}>
                    <Select
                      value={link}
                      onValueChange={(value) => dispatch({ type: "bannerLink", index, item: j, link: value as BannerLink })}
                      disabled={!editable}
                    >
                      <SelectTrigger size="sm" aria-label={t("miniapp.layout.banner_link")} />
                      <SelectContent>
                        {LINKS.map((value) => (
                          <SelectItem key={value} value={value}>
                            {t(`miniapp.layout.link_${value}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  {link === "app" ? (
                    <Field label={t("miniapp.layout.banner_app")} error={issue("banners", j, "app")}>
                      <Select value={app} onValueChange={(value) => patch({ app: value })} disabled={!editable}>
                        <SelectTrigger
                          size="sm"
                          aria-label={t("miniapp.layout.banner_app")}
                          placeholder={t("miniapp.layout.banner_app_pick")}
                          tone={issue("banners", j, "app") ? "error" : "default"}
                        />
                        <SelectContent>
                          {/* A slug the draft already holds stays choosable even when it is no longer published. */}
                          {(app && !choices.includes(app) ? [app, ...choices] : choices).map((slug) => (
                            <SelectItem key={slug} value={slug}>
                              {`${nameOf(slug)} · ${slug}`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  ) : link === "url" ? (
                    <Input
                      label={t("miniapp.layout.banner_url")}
                      size="sm"
                      className="[&_input]:font-mono"
                      type="url"
                      maxLength={MAX_ASSET_URL}
                      placeholder="https://"
                      value={banner.url ?? ""}
                      error={issue("banners", j, "url")}
                      disabled={!editable}
                      onChange={(event) => patch({ url: event.target.value })}
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
      {issue("banners", null) ? <p className="text-xs text-danger">{issue("banners", null)}</p> : null}
      {editable && banners.length < MAX_BANNERS ? (
        <Button
          variant="outline"
          size="sm"
          leadingIcon={<Plus aria-hidden />}
          onClick={() => dispatch({ type: "addSub", index, list: "banners" })}
        >
          {t("miniapp.layout.add_banner")}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * A section's «тун удахгүй» tiles: services announced before they are mini
 * apps, each a name and an icon. The launcher draws them after the apps, and
 * a tap says «тун удахгүй».
 */
export function SoonList({
  section,
  index,
  issue,
  editable,
  dispatch,
}: {
  section: LayoutSection;
  index: number;
  issue: SubIssue;
  editable: boolean;
  dispatch: Dispatch<LayoutAction>;
}) {
  const { t } = useI18n();
  const soon = section.soon ?? [];
  if (!editable && soon.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">
        {t("miniapp.layout.soon_items")}
        <span className="ms-2 tabular text-xs text-muted">
          {soon.length}/{MAX_SOON}
        </span>
      </p>
      {editable ? <p className="text-xs text-muted">{t("miniapp.layout.soon_hint")}</p> : null}
      {soon.length > 0 ? (
        <ol className="divide-y divide-line rounded-lg border border-line">
          {soon.map((item, j) => {
            const label = item.title.trim() || t("miniapp.layout.soon_label", { n: j + 1 });
            const patch = (change: Partial<SoonItem>) => dispatch({ type: "patchSoon", index, item: j, patch: change });
            return (
              <li key={j} className="flex flex-wrap items-start gap-3 px-3 py-3" role="group" aria-label={label}>
                <span className="tabular w-5 pt-2 text-xs text-muted">{j + 1}</span>
                <AppIcon name={label} iconUrl={isAssetUrl(item.icon_url.trim()) ? item.icon_url.trim() : undefined} size={44} />
                <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                  <Input
                    label={t("miniapp.layout.soon_title")}
                    size="sm"
                    maxLength={MAX_SOON_TITLE}
                    value={item.title}
                    error={issue("soon", j, "title")}
                    disabled={!editable}
                    onChange={(event) => patch({ title: event.target.value })}
                  />
                  <Input
                    label={t("miniapp.layout.item_id")}
                    size="sm"
                    className="[&_input]:font-mono"
                    maxLength={40}
                    value={item.id}
                    error={issue("soon", j, "id")}
                    disabled={!editable}
                    onChange={(event) => patch({ id: event.target.value.toLowerCase() })}
                  />
                  <Input
                    label={t("miniapp.layout.soon_icon")}
                    size="sm"
                    className="sm:col-span-2 [&_input]:font-mono"
                    maxLength={MAX_ASSET_URL}
                    placeholder="/brand/miniapp/soon/…"
                    helperText={t("miniapp.layout.soon_icon_hint")}
                    value={item.icon_url}
                    error={issue("soon", j, "icon_url")}
                    disabled={!editable}
                    onChange={(event) => patch({ icon_url: event.target.value })}
                  />
                </div>
                {editable ? (
                  <MoveRemove
                    name={label}
                    first={j === 0}
                    last={j === soon.length - 1}
                    onMove={(delta) => dispatch({ type: "moveSub", index, list: "soon", item: j, delta })}
                    onRemove={() => dispatch({ type: "removeSub", index, list: "soon", item: j })}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}
      {issue("soon", null) ? <p className="text-xs text-danger">{issue("soon", null)}</p> : null}
      {editable && soon.length < MAX_SOON ? (
        <Button
          variant="outline"
          size="sm"
          leadingIcon={<Plus aria-hidden />}
          onClick={() => dispatch({ type: "addSub", index, list: "soon" })}
        >
          {t("miniapp.layout.add_soon")}
        </Button>
      ) : null}
    </div>
  );
}

/** The picture as the launcher crops it (2:1), or a placeholder while the address is not one it would load. */
function BannerThumb({ banner }: { banner: Banner }) {
  const { t } = useI18n();
  const src = banner.image_url.trim();
  const [failed, setFailed] = useState<string | null>(null);
  const shown = isAssetUrl(src) && failed !== src;
  return (
    <span className="grid aspect-[2/1] w-28 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-surface-2 text-muted">
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element -- the operator's picture, from /brand/ or an https address they chose
        <img src={src} alt="" className="size-full object-cover" onError={() => setFailed(src)} />
      ) : (
        <ImageOff className="size-4" aria-label={t("miniapp.layout.no_image")} />
      )}
    </span>
  );
}

function MoveRemove({
  name,
  first,
  last,
  onMove,
  onRemove,
}: {
  name: string;
  first: boolean;
  last: boolean;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  return (
    <span className="flex shrink-0 gap-1">
      <IconButton
        variant="ghost"
        size="sm"
        icon={<ArrowUp aria-hidden />}
        aria-label={t("miniapp.layout.move_up", { name })}
        disabled={first}
        onClick={() => onMove(-1)}
      />
      <IconButton
        variant="ghost"
        size="sm"
        icon={<ArrowDown aria-hidden />}
        aria-label={t("miniapp.layout.move_down", { name })}
        disabled={last}
        onClick={() => onMove(1)}
      />
      <IconButton
        variant="ghost"
        size="sm"
        icon={<X aria-hidden />}
        aria-label={t("miniapp.layout.remove_item", { name })}
        onClick={onRemove}
      />
    </span>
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
