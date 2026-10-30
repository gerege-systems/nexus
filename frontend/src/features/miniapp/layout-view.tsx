"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { CSSProperties, ReactNode } from "react";
import { Badge, cn, toast } from "@gerege-systems/ui";
import { ExternalLink, Wrench } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import type { PublicApp } from "@/features/miniapp/api/miniapp";
import type { CategoryTile, ResolvedBanner, ResolvedSection, SoonItem } from "@/features/miniapp/api/miniapp-console";
import { AppIcon, appearing } from "./parts";

/**
 * A home screen as the module resolved it (GET /miniapp/layout, or an
 * operator's preview of any version): featured strips, grids, a category's
 * apps, and a row of category tiles. One renderer for both, so what the
 * operator previews is what a person's launcher draws. Banners lead to an
 * app or a page; «soon» tiles come after a section's apps and answer a tap
 * with «тун удахгүй».
 *
 * `onOpen` makes every app a button (the launcher); without it the screen is
 * a picture (the preview). `onCategory` does the same for category tiles.
 */
export function LayoutView({
  sections,
  onOpen,
  onCategory,
}: {
  sections: readonly ResolvedSection[];
  onOpen?: (app: PublicApp) => void;
  onCategory?: (category: string) => void;
}) {
  return (
    <div className="space-y-6">
      {sections.map((section, i) => (
        <section key={section.id} aria-labelledby={`layout-${section.id}`} {...appearing(i, "space-y-3")}>
          {section.type === "banner" && !section.title ? (
            // A carousel needs no heading to be understood; an untitled one is named for the screen reader only.
            <h2 id={`layout-${section.id}`} className="sr-only">
              <Heading section={section} />
            </h2>
          ) : (
            <h2 id={`layout-${section.id}`} className="text-base font-semibold text-foreground">
              {section.title || <Heading section={section} />}
            </h2>
          )}
          <SectionBody section={section} onOpen={onOpen} onCategory={onCategory} />
        </section>
      ))}
    </div>
  );
}

/** A section the operator left untitled: its category's name, or what kind of section it is. */
function Heading({ section }: { section: ResolvedSection }) {
  const { t } = useI18n();
  return <>{section.category ? t(`miniapp.category.${section.category}`) : t(`miniapp.layout.type_${section.type}`)}</>;
}

function SectionBody({
  section,
  onOpen,
  onCategory,
}: {
  section: ResolvedSection;
  onOpen?: (app: PublicApp) => void;
  onCategory?: (category: string) => void;
}) {
  const apps = section.apps ?? [];
  const soon = section.soon ?? [];
  switch (section.type) {
    case "banner":
      return (
        <ul className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2">
          {(section.banners ?? []).map((banner) => (
            <li key={banner.id} className="w-[min(100%,28rem)] shrink-0 snap-start">
              <BannerCard banner={banner} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      );
    case "featured":
      return (
        <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
          {apps.map((app) => (
            <li key={app.slug} className="w-60 shrink-0 snap-start">
              <FeaturedCard app={app} onOpen={onOpen} />
            </li>
          ))}
          {soon.map((item) => (
            <li key={`soon-${item.id}`} className="w-60 shrink-0 snap-start">
              <SoonTile item={item} live={!!onOpen} wide />
            </li>
          ))}
        </ul>
      );
    case "categories":
      return (
        <ul className="flex flex-wrap gap-2">
          {(section.categories ?? []).map((tile) => (
            <li key={tile.category}>
              <CategoryChip tile={tile} onCategory={onCategory} />
            </li>
          ))}
        </ul>
      );
    default: {
      // A grid names its columns (3–5); a category section draws as a grid of four.
      const columns = Math.min(Math.max(section.columns ?? 4, 3), 5);
      return (
        <ul
          className="grid grid-cols-3 gap-x-2 gap-y-4 sm:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
          style={{ "--cols": columns } as CSSProperties}
        >
          {apps.map((app) => (
            <li key={app.slug}>
              <CompactTile app={app} onOpen={onOpen} />
            </li>
          ))}
          {soon.map((item) => (
            <li key={`soon-${item.id}`}>
              <SoonTile item={item} live={!!onOpen} />
            </li>
          ))}
        </ul>
      );
    }
  }
}

/** A button when the screen opens apps, a plain block when it only shows them. */
function Pressable({
  label,
  onPress,
  className,
  children,
}: {
  label: string;
  onPress?: () => void;
  className: string;
  children: ReactNode;
}) {
  if (!onPress) return <div className={className}>{children}</div>;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onPress}
      className={cn("motion-press text-start focus-visible:outline-2 focus-visible:outline-offset-2", className)}
    >
      {children}
    </button>
  );
}

function FeaturedCard({ app, onOpen }: { app: PublicApp; onOpen?: (app: PublicApp) => void }) {
  const { t } = useI18n();
  return (
    <Pressable
      label={t("miniapp.person.open_details", { name: app.name })}
      onPress={onOpen ? () => onOpen(app) : undefined}
      className="flex h-full w-full items-center gap-3 rounded-xl border border-line bg-surface p-4"
    >
      <AppIcon name={app.name} iconUrl={app.icon_url} accent={app.accent_color} size={52} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-foreground">{app.name}</span>
        <span className="line-clamp-2 block text-xs text-muted">{app.subtitle || app.developer_name}</span>
        <Marks app={app} />
      </span>
    </Pressable>
  );
}

function CompactTile({ app, onOpen }: { app: PublicApp; onOpen?: (app: PublicApp) => void }) {
  const { t } = useI18n();
  return (
    <Pressable
      label={t("miniapp.person.open_details", { name: app.name })}
      onPress={onOpen ? () => onOpen(app) : undefined}
      className={cn("flex w-full flex-col items-center gap-1.5 rounded-xl p-1 text-center", app.status === "maintenance" && "opacity-75")}
    >
      <AppIcon name={app.name} iconUrl={app.icon_url} accent={app.accent_color} size={52} />
      <span className="line-clamp-2 w-full text-center text-xs font-medium text-foreground">{app.name}</span>
    </Pressable>
  );
}

/**
 * One banner: the picture at 2:1 with its title and subtitle over a gradient.
 * In the launcher it opens its app (the same sheet a tile opens) or its page
 * in a new tab; a banner that leads nowhere, and every banner in a preview,
 * is only a picture.
 */
function BannerCard({ banner, onOpen }: { banner: ResolvedBanner; onOpen?: (app: PublicApp) => void }) {
  const { t } = useI18n();
  const label = banner.title || banner.app?.name || banner.id;
  const body = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- the operator's picture: a /brand/ path on this origin, or an https address they chose */}
      <img src={banner.image_url} alt="" className="absolute inset-0 size-full object-cover" />
      {banner.title || banner.subtitle ? (
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pt-8 pb-3 text-start text-white">
          {banner.title ? <span className="block truncate text-base font-semibold">{banner.title}</span> : null}
          {banner.subtitle ? <span className="line-clamp-2 block text-xs text-white/85">{banner.subtitle}</span> : null}
        </span>
      ) : null}
      {banner.url ? <ExternalLink className="absolute end-3 top-3 size-4 text-white drop-shadow" aria-hidden /> : null}
    </>
  );
  const frame = "relative block aspect-[2/1] w-full overflow-hidden rounded-2xl border border-line bg-surface-2";
  if (onOpen && banner.app) {
    const app = banner.app;
    return (
      <button
        type="button"
        aria-label={t("miniapp.layout.banner_open", { name: app.name })}
        onClick={() => onOpen(app)}
        className={cn("motion-press focus-visible:outline-2 focus-visible:outline-offset-2", frame)}
      >
        {body}
      </button>
    );
  }
  if (onOpen && banner.url) {
    return (
      <a
        href={banner.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("miniapp.layout.banner_open", { name: label })}
        className={cn("motion-press focus-visible:outline-2 focus-visible:outline-offset-2", frame)}
      >
        {body}
      </a>
    );
  }
  return (
    <div className={frame} role="img" aria-label={label}>
      {body}
    </div>
  );
}

/** A service that is not an app yet: drawn like one, marked «тун удахгүй», and only that on a tap. */
function SoonTile({ item, live, wide = false }: { item: SoonItem; live: boolean; wide?: boolean }) {
  const { t } = useI18n();
  const badge = (
    <Badge variant="subtle" tone="info">
      {t("miniapp.layout.soon_badge")}
    </Badge>
  );
  return (
    <Pressable
      label={`${item.title}, ${t("miniapp.layout.soon_badge")}`}
      onPress={live ? () => toast({ variant: "info", title: t("miniapp.layout.soon_toast", { name: item.title }) }) : undefined}
      className={
        wide
          ? "flex h-full w-full items-center gap-3 rounded-xl border border-dashed border-line bg-surface p-4"
          : "flex w-full flex-col items-center gap-1.5 rounded-xl p-1 text-center"
      }
    >
      <span className="opacity-80">
        <AppIcon name={item.title} iconUrl={item.icon_url} size={52} />
      </span>
      {wide ? (
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-foreground">{item.title}</span>
          <span className="mt-1 flex">{badge}</span>
        </span>
      ) : (
        <>
          <span className="line-clamp-2 w-full text-center text-xs font-medium text-foreground">{item.title}</span>
          {badge}
        </>
      )}
    </Pressable>
  );
}

function CategoryChip({ tile, onCategory }: { tile: CategoryTile; onCategory?: (category: string) => void }) {
  const { t } = useI18n();
  const name = t(`miniapp.category.${tile.category}`);
  return (
    <Pressable
      label={t("miniapp.layout.category_tile", { name, count: tile.count })}
      onPress={onCategory ? () => onCategory(tile.category) : undefined}
      className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-foreground"
    >
      {name}
      <span className="tabular text-xs text-muted">{tile.count}</span>
    </Pressable>
  );
}

function Marks({ app }: { app: PublicApp }) {
  const { t } = useI18n();
  if (app.status !== "maintenance" && !app.connected) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {app.status === "maintenance" ? (
        <Badge variant="subtle" tone="warning" icon={<Wrench className="size-3" aria-hidden />}>
          {t("miniapp.status.maintenance")}
        </Badge>
      ) : null}
      {app.connected ? (
        <Badge variant="subtle" tone="success" dot>
          {t("miniapp.person.connected")}
        </Badge>
      ) : null}
    </span>
  );
}
