"use client";

/**
 * «Ажлын орчин»: the person's home and every organisation they may act for, as one card each in a
 * popup (the layout of contract.mn's). The list and the switch are the shell's (useTenants): an
 * organisation e-ID knows but this deployment does not is registered when chosen, its chooser its
 * first admin.
 */

import { Check, ChevronRight } from "lucide-react";
import { Alert, Dialog, DialogContent, DialogDescription, DialogTitle, Spinner, cn } from "@gerege-systems/ui";

import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { useTenants, type TenantOption } from "@/shell/tenant-choices";
import { initialsOf } from "@/shell/user-menu";
import { isHome } from "@/shell/workspace-kind.mjs";

export function WorkspacePopup({ open, current, onClose }: { open: boolean; current?: string; onClose: () => void }) {
  const { t } = useI18n();
  const { tenants, choices, switching, failed, switchTo } = useTenants(open);
  const home = tenants?.find((o) => isHome(o));
  const rows: TenantOption[] = [...(home ? [home] : []), ...(choices ?? []).filter((o) => !isHome(o))];

  const sub = (o: TenantOption) =>
    isHome(o)
      ? t("board.ws.home_sub")
      : o.unregistered
        ? t("board.ws.unregistered")
        : o.sandbox
          ? t("board.ws.sandbox_sub")
          : t("board.ws.org_sub");

  // One row: an icon, the name and a line under it, a tick on the current one. The accent tokens
  // rather than --board: the dialog is portalled out of the board's frame, where --board is set.
  const row = (o: TenantOption) => {
    const on = o.id === current;
    return (
      <li key={o.id}>
        <button
          type="button"
          disabled={switching}
          aria-current={on ? "true" : undefined}
          onClick={() => (on ? onClose() : void switchTo(o.id))}
          className={cn(
            "flex w-full items-center gap-3 px-3 py-2.5 text-left outline-none disabled:opacity-70",
            "focus-visible:bg-surface-hover",
            on ? "bg-accent-soft" : "hover:bg-surface-hover",
          )}
        >
          <span
            aria-hidden
            className={cn(
              // The workspace's letters, round as everywhere.
              "grid size-9 shrink-0 place-items-center rounded-full text-[12.5px] font-extrabold",
              on ? "bg-accent text-on-accent" : "bg-background-muted text-accent",
            )}
          >
            {initialsOf(o.name)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="truncate text-[14.5px] leading-tight font-bold">{isHome(o) ? t("board.ws.home") : o.name}</b>
            <span className="truncate text-[12px] leading-snug text-subtle">{sub(o)}</span>
          </span>
          {on ? (
            <Check aria-hidden className="size-[18px] shrink-0 text-accent" strokeWidth={3} />
          ) : (
            <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
          )}
        </button>
      </li>
    );
  };
  const list = "m-0 list-none divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-surface p-0";
  const orgs = rows.filter((o) => !isHome(o));

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()} className="max-w-[440px] gap-3 rounded-[20px] p-5">
        <div className="flex flex-col gap-1 pe-8">
          <DialogTitle className="text-[18px] font-extrabold">{t("board.ws.title")}</DialogTitle>
          <DialogDescription className="text-[13px] leading-snug text-subtle">{t("board.ws.lede")}</DialogDescription>
        </div>
        {failed ? <Alert variant="danger">{failed}</Alert> : null}
        {choices === null ? (
          <Spinner />
        ) : (
          <div className="flex max-h-[60dvh] flex-col gap-3 overflow-y-auto">
            {home ? <ul className={list}>{row(home)}</ul> : null}
            {orgs.length ? (
              <div className="flex flex-col gap-1.5">
                <span className="px-1 text-[11px] font-bold tracking-[0.06em] text-subtle uppercase">{t("board.ws.orgs")}</span>
                <ul className={list}>{orgs.map(row)}</ul>
              </div>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
