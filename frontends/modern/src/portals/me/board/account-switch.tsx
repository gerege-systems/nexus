"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The bar's one account control, as esign's (docs/FRONTEND_MODERN.md): who is signed in, the workspaces to work in —
// the person's own first, then each organisation, the current one marked — and signing out. The language and the
// text size are «Тохиргоо»'s (Харагдах байдал), not this menu's.

import { useState } from "react";
import { Check, ChevronsUpDown, LogOut } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useI18n } from "@/shared/i18n";
import { useTenants } from "@/shell/tenant-choices";
import { initialsOf } from "@/shell/user-menu";
import { isHome } from "@/shell/workspace-kind.mjs";

type User = { name?: string; email?: string; tenant_id?: string; tenant_name?: string };

/** A face: the person's in the brand's yellow, an organisation's in the brand's colour. */
function Face({ name, org, size = "size-9" }: { name: string; org?: boolean; size?: string }) {
  return (
    <i
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full text-[length:var(--t-12)] font-extrabold not-italic",
        size,
        org ? "bg-primary text-primary-foreground" : "border border-[var(--c-yellow)] bg-[var(--c-yellow-soft)] text-[var(--c-ink)]",
      )}
    >
      {initialsOf(name)}
    </i>
  );
}

export function AccountSwitch({ user, home, onLogout }: { user: User; home: boolean; onLogout: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { choices, switching, failed, switchTo } = useTenants(open);
  const here = (home ? user.name : user.tenant_name) || "";
  const list = [...(choices ?? []).filter((o) => isHome(o)), ...(choices ?? []).filter((o) => !isHome(o))];
  const row = "flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[var(--r-card)]! px-3!";
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={t("board.ws.title")}
          className="flex h-11 min-w-0 items-center gap-2.5 rounded-full border border-line bg-surface p-1 pe-3 text-start outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-muted"
        >
          <Face name={here} org={!home} />
          <span className="hidden min-w-0 flex-col leading-tight xl:flex">
            <b className="max-w-44 truncate text-[length:var(--t-14)] font-extrabold text-foreground">{here}</b>
            <small className="truncate text-[length:var(--t-12)] text-muted-foreground">
              {t(home ? "board.ws.home_kind" : "board.ws.org_kind")} ·{" "}
              <em className="font-bold not-italic">{t("web.action.switch").toLowerCase()}</em>
            </small>
          </span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="flex w-[340px] flex-col rounded-[var(--r-panel)]! border-line p-2! shadow-[0_30px_60px_-24px_rgba(15,20,48,0.45)]"
      >
        <div className="flex items-center gap-3 px-3 pt-2 pb-3">
          <Face name={user.name ?? ""} size="size-11" />
          <span className="flex min-w-0 flex-col leading-tight">
            <b className="truncate text-[length:var(--t-14)] font-extrabold text-foreground">{user.name}</b>
            <small className="truncate text-[length:var(--t-12)] text-muted-foreground">{user.email}</small>
          </span>
        </div>
        <b className="px-3 pt-3 pb-1 text-[length:var(--t-12)] font-extrabold tracking-[0.07em] text-muted-foreground uppercase">
          {t("board.ws.title")}
        </b>
        {choices === null ? (
          <p className="m-0 px-3 py-2 text-[length:var(--t-12)] text-muted-foreground">{t("base.message.loading")}</p>
        ) : null}
        {list.map((o) => {
          const mine = isHome(o);
          const cur = o.id === user.tenant_id;
          return (
            <DropdownMenuItem
              key={o.id}
              disabled={switching}
              data-cur={cur || undefined}
              onSelect={() => {
                if (!cur) void switchTo(o.id);
              }}
              className={cn(
                row,
                cur && "bg-[var(--c-brand-soft)] shadow-[inset_0_0_0_1px_var(--primary)] data-[highlighted]:bg-[var(--c-brand-soft)]",
              )}
            >
              <Face name={mine ? (user.name ?? "") : o.name} org={!mine} />
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <b className="truncate text-[length:var(--t-14)] font-extrabold text-foreground">
                  {mine ? t("board.ws.home_kind") : o.name}
                </b>
                <small className="truncate text-[length:var(--t-12)] text-muted-foreground">
                  {mine ? user.name : o.unregistered ? o.slug : t("board.ws.org_kind")}
                </small>
              </span>
              {cur ? <Check aria-hidden className="size-[18px] text-primary" /> : null}
            </DropdownMenuItem>
          );
        })}
        {failed ? (
          <p role="alert" className="m-0 px-3 py-2 text-[length:var(--t-12)] text-danger">
            {failed}
          </p>
        ) : null}
        <hr className="mx-2 my-2 h-px border-0 bg-line" />
        <DropdownMenuItem onSelect={onLogout} className="flex h-11 items-center gap-3 rounded-[var(--r-btn)]! px-3! font-bold text-danger!">
          <span aria-hidden className="grid size-[30px] place-items-center rounded-[var(--r-btn)] bg-[var(--c-red-soft)] [&>svg]:size-4">
            <LogOut />
          </span>
          {t("web.action.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
