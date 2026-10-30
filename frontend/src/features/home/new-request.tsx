"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Хүсэлт гаргах»: the kinds of request there are to make here, each app's under
// its name — what the installed apps take (GET /menus/requests, an entry each
// declares with `request`), and in a home the platform's own, asking to join an
// organisation. Choosing one opens its form: the app's screen, or the join dialog.

import Link from "next/link";
import { Building2, ChevronRight } from "lucide-react";

import { Dialog, DialogContent, DialogTitle } from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { MenuIcon } from "@/shell/icons";

type Kind = Awaited<ReturnType<typeof api.getRequestKinds>>[number];

export function NewRequestDialog({ home, onClose, onAskToJoin }: { home: boolean; onClose: () => void; onAskToJoin: () => void }) {
  const { t } = useI18n();
  const kinds = useResource(() => api.getRequestKinds(), { initial: null as Kind[] | null });
  const byApp = new Map<string, Kind[]>();
  for (const kind of [...(kinds.data ?? [])].sort((a, b) => a.order - b.order)) {
    const app = kind.app_name || kind.app_id || "";
    byApp.set(app, [...(byApp.get(app) ?? []), kind]);
  }
  const row =
    "flex min-h-14 w-full items-center gap-3 border-t border-line px-4 py-2.5 text-start first:border-t-0 hover:bg-background-subtle";
  const glyph = "grid size-9 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent-subtle-foreground [&_svg]:size-[18px]";

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...keepTypedInput()} className="max-w-md gap-4">
        <DialogTitle>{t("web.inbox.new")}</DialogTitle>
        {home ? (
          <section className="overflow-hidden rounded-2xl border border-line">
            <button type="button" className={row} onClick={onAskToJoin}>
              <span aria-hidden className={glyph}>
                <Building2 />
              </span>
              <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">{t("me.view.ask_title")}</span>
              <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
            </button>
          </section>
        ) : null}
        {[...byApp].map(([app, list]) => (
          <section key={app} className="flex flex-col gap-1.5">
            <h3 className="m-0 px-1 text-xs font-bold tracking-[0.06em] text-subtle uppercase">{app}</h3>
            <div className="overflow-hidden rounded-2xl border border-line">
              {list.map((kind) =>
                kind.path ? (
                  <Link key={kind.id} href={kind.path} onClick={onClose} className={row}>
                    <span aria-hidden className={glyph}>
                      <MenuIcon name={kind.icon} />
                    </span>
                    <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">{kind.label}</span>
                    <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
                  </Link>
                ) : (
                  <a key={kind.id} href={kind.external_url} target="_blank" rel="noopener noreferrer" className={row}>
                    <span aria-hidden className={glyph}>
                      <MenuIcon name={kind.icon} />
                    </span>
                    <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">{kind.label}</span>
                    <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
                  </a>
                ),
              )}
            </div>
          </section>
        ))}
        {kinds.data && kinds.data.length === 0 && !home ? (
          <p className="m-0 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-subtle">
            {t("web.inbox.no_kinds")}
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
