"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Үйлчилгээ»'s pieces, as the 2026-10 design draws them (./services): a
// service's tile and row, the star that saves it, and the dialog that tells
// what it is before it opens.

import { Building2, Star } from "lucide-react";

import { Button, Dialog, DialogContent, DialogTitle, cn } from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { toneFor } from "@/shared/tones";
import { MenuIcon } from "@/shell/icons";

/** One service: an app's screen (path or external_url), or the platform's own (onClick). */
export type Service = {
  id: string;
  label: string;
  icon: string;
  order: number;
  path?: string;
  external_url?: string;
  description?: string;
  app_id?: string;
  app_name?: string;
  /** A kind of request (MenuDefinition.Request, the join) rather than a tool. */
  request?: boolean;
  onClick?: () => void;
};

/** The tinted square a service is drawn in: its app's tone, as the rail's tiles are. */
export function ServiceGlyph({ service, size }: { service: Service; size: "sm" | "md" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        `tone-${toneFor(service.app_id || service.id)}`,
        "grid shrink-0 place-items-center bg-[var(--tone-soft)] text-[var(--tone-fg)]",
        size === "sm" && "size-10 rounded-xl [&_svg]:size-[18px]",
        size === "md" && "size-[46px] rounded-[14px] [&_svg]:size-[22px]",
        size === "lg" && "size-14 rounded-2xl [&_svg]:size-[26px]",
      )}
    >
      {service.onClick ? <Building2 /> : <MenuIcon name={service.icon} />}
    </span>
  );
}

/** «Хүсэлт» or «Хэрэгсэл»: what choosing it starts. */
export function TypePill({ service, large }: { service: Service; large?: boolean }) {
  const { t } = useI18n();
  return (
    <span
      className={cn(
        service.request ? "tone-blue" : "tone-violet",
        "rounded-full bg-[var(--tone-soft)] font-bold text-[var(--tone-ink)]",
        large ? "px-2.5 py-0.5 text-xs" : "px-[9px] py-[3px] text-[11px]",
      )}
    >
      {t(service.request ? "web.services.type.request" : "web.services.type.tool")}
    </span>
  );
}

export function PinButton({ pinned, onToggle, className }: { pinned: boolean; onToggle: () => void; className?: string }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={pinned}
      aria-label={t(pinned ? "web.services.unpin" : "web.services.pin")}
      className={cn("grid size-9 place-items-center rounded-full", pinned ? "tone-amber text-[var(--tone-fg)]" : "text-subtle", className)}
    >
      <Star className={cn("size-[18px]", pinned && "fill-current")} aria-hidden />
    </button>
  );
}

/** A service as a tile of the grid. */
export function ServiceTile({
  service,
  pinned,
  onPin,
  onOpen,
}: {
  service: Service;
  pinned: boolean;
  onPin: () => void;
  onOpen: () => void;
}) {
  return (
    <div className="relative flex flex-col rounded-[20px] border border-line bg-surface transition-[border-color,box-shadow] hover:border-accent/30 hover:shadow-[0_6px_18px_rgb(15_26_74/6%)]">
      <button
        type="button"
        onClick={onOpen}
        className="flex flex-1 flex-col gap-3 rounded-[20px] px-[18px] pt-[18px] pb-3.5 text-start text-foreground"
      >
        <ServiceGlyph service={service} size="md" />
        <span className="flex flex-col gap-1 pe-7">
          <b className="text-[15px] leading-[1.3] font-bold">{service.label}</b>
          {service.description ? <span className="text-[13px] leading-[1.45] text-muted">{service.description}</span> : null}
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-1.5">
          <TypePill service={service} />
        </span>
      </button>
      <PinButton pinned={pinned} onToggle={onPin} className="absolute top-2.5 right-2.5" />
    </div>
  );
}

/** A service as a row of the list. */
export function ServiceRow({
  service,
  pinned,
  onPin,
  onOpen,
}: {
  service: Service;
  pinned: boolean;
  onPin: () => void;
  onOpen: () => void;
}) {
  return (
    <div className="flex items-center border-b border-line bg-surface last:border-b-0 hover:bg-background-subtle">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-[68px] min-w-0 flex-1 items-center gap-3.5 py-2.5 ps-4 pe-2 text-start text-foreground"
      >
        <ServiceGlyph service={service} size="sm" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-sm font-bold">{service.label}</b>
          {service.description ? <span className="truncate text-xs text-muted">{service.description}</span> : null}
        </span>
        <TypePill service={service} />
      </button>
      <PinButton pinned={pinned} onToggle={onPin} className="me-1.5 size-11" />
    </div>
  );
}

/** A service as an icon of a phone's grid: the icon and its name under it. */
export function ServiceIcon({ service, onOpen }: { service: Service; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex w-full flex-col items-center gap-1.5 text-center">
      <ServiceGlyph service={service} size="lg" />
      <span className="line-clamp-2 text-[12px] leading-tight font-semibold text-foreground">{service.label}</span>
    </button>
  );
}

/** What a service is, from which app, before it opens: a dialog, a bottom sheet on a phone. */
export function ServiceDialog({
  service,
  provider,
  pinned,
  onPin,
  onRun,
  onClose,
}: {
  service: Service;
  provider: string;
  pinned: boolean;
  onPin: () => void;
  onRun: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...keepTypedInput()} aria-describedby={undefined} className="max-w-[480px] rounded-3xl p-6">
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3.5 pe-8">
            <ServiceGlyph service={service} size="lg" />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <DialogTitle className="text-[19px] font-extrabold">{service.label}</DialogTitle>
              <span className="text-[13px] text-muted">
                {service.app_name || t("web.services.platform")}
                {provider ? (
                  <>
                    {" · "}
                    <span className="font-mono text-xs">{provider}</span>
                  </>
                ) : null}
              </span>
            </span>
          </div>
          {service.description ? <p className="m-0 text-sm leading-[1.55] text-muted">{service.description}</p> : null}
          <div className="flex flex-wrap gap-1.5">
            <TypePill service={service} large />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-12 rounded-[14px]" onClick={onPin}>
              {t(pinned ? "web.services.unpin" : "web.services.pin")}
            </Button>
            <Button className="h-12 rounded-[14px]" onClick={onRun}>
              {t(service.request ? "web.services.start" : "web.services.open")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
