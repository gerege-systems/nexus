"use client";

/**
 * «Ажлын орчин»: the person's home and every organisation they may act for, as one card each in a
 * popup (the layout of contract.mn's). The list and the switch are the shell's (useTenants): an
 * organisation eID knows but this deployment does not is registered when chosen, its chooser its
 * first admin.
 */

import { Building2, Check, ChevronRight, UserRound } from "lucide-react";
import { Alert, Dialog, DialogContent, DialogDescription, DialogTitle, Spinner, cn } from "@gerege-systems/ui";

import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { useTenants, type TenantOption } from "@/shell/tenant-choices";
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

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()} className="max-w-[560px] rounded-[24px] p-6">
        <DialogTitle className="text-[22px] font-extrabold">{t("board.ws.title")}</DialogTitle>
        <DialogDescription className="text-[14.5px] text-foreground/80">{t("board.ws.lede")}</DialogDescription>
        {failed ? <Alert variant="danger">{failed}</Alert> : null}
        {choices === null ? (
          <Spinner />
        ) : (
          <ul className="m-0 flex max-h-[60dvh] list-none flex-col gap-2.5 overflow-y-auto p-0">
            {rows.map((o) => {
              const on = o.id === current;
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    disabled={switching}
                    aria-current={on ? "true" : undefined}
                    onClick={() => (on ? onClose() : void switchTo(o.id))}
                    className={cn(
                      "flex w-full items-center gap-4 rounded-[14px] border px-4 py-3.5 text-left disabled:opacity-70",
                      on
                        ? "border-[var(--board)] bg-[color-mix(in_srgb,var(--board)_12%,transparent)]"
                        : "border-line bg-surface hover:bg-surface-hover",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-xl bg-surface-hover [&>svg]:size-[18px]",
                        on ? "bg-surface text-foreground" : "text-[var(--board)]",
                      )}
                    >
                      {isHome(o) ? <UserRound /> : <Building2 />}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <b className="truncate text-[17px] font-extrabold">{isHome(o) ? t("board.ws.home") : o.name}</b>
                      <span className="text-[13.5px] leading-snug text-foreground/80">{sub(o)}</span>
                    </span>
                    {on ? (
                      <Check aria-hidden className="size-6 shrink-0 text-[var(--board)]" strokeWidth={3} />
                    ) : (
                      <ChevronRight aria-hidden className="size-5 shrink-0 text-subtle" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
