"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The bar's operator face and its one menu (as the person's account control, portals/me/board/account-switch): who,
// which role, «Миний бүртгэл» — the operator's own account (name, password, e-ID, their recent actions) in a popup —
// and «Гарах». The account is not a Тохиргоо row. The old /cp/profile and /cp/config/account land here (?me=1).

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleUser, LogOut } from "lucide-react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { initialsOf } from "@/shell/account-menu";
import type { Operator } from "../api";
import ProfileAccount from "../profile-account";
import { k } from "./kit";

function Face({ name, size = "size-9" }: { name: string; size?: string }) {
  return (
    <i
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full border border-[var(--c-yellow)] bg-[var(--c-yellow-soft)] text-[length:var(--t-12)] font-extrabold text-[var(--c-ink)] not-italic ${size}`}
    >
      {initialsOf(name)}
    </i>
  );
}

export function Who({ operator, onSignOut }: { operator: Operator; onSignOut: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const path = usePathname() ?? "/cp";
  const asked = useSearchParams().get("me") === "1";
  const [opened, setOpened] = useState(false);
  const account = opened || asked;
  const name = operator.name || operator.email;
  const close = () => {
    setOpened(false);
    if (asked) router.replace(path, { scroll: false });
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t(k("cp.x.account_menu"), { name })}
            className="flex h-11 items-center gap-2.5 rounded-full border border-line bg-surface p-1 text-start outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-muted xl:pe-3"
          >
            <Face name={name} />
            <span className="hidden min-w-0 flex-col leading-tight xl:flex">
              <b className="max-w-40 truncate text-[length:var(--t-14)] font-extrabold text-foreground">{name}</b>
              <small className="truncate text-[length:var(--t-12)] text-muted-foreground">{t(k(`cp.role.${operator.role}`))}</small>
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="flex w-[300px] flex-col rounded-[var(--r-panel)]! border-line p-2!">
          <div className="flex items-center gap-3 px-3 pt-2 pb-3">
            <Face name={name} size="size-11" />
            <span className="flex min-w-0 flex-col leading-tight">
              <b className="truncate text-[length:var(--t-14)] font-extrabold text-foreground">{name}</b>
              <small className="truncate text-[length:var(--t-12)] text-muted-foreground">
                {operator.email} · {t(k(`cp.role.${operator.role}`))}
              </small>
            </span>
          </div>
          <DropdownMenuItem
            onSelect={() => setOpened(true)}
            className="flex h-11 items-center gap-3 rounded-[var(--r-btn)]! px-3! font-bold"
          >
            <CircleUser aria-hidden className="size-4" />
            {t(k("cp.x.my_account"))}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={onSignOut}
            className="flex h-11 items-center gap-3 rounded-[var(--r-btn)]! px-3! font-bold text-danger!"
          >
            <LogOut aria-hidden className="size-4" />
            {t("web.action.logout")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {account ? (
        <Dialog open onOpenChange={(o) => !o && close()}>
          <DialogContent {...keepTypedInput()} size="lg" className="max-h-[90dvh] overflow-y-auto">
            <DialogTitle>{t(k("cp.x.my_account"))}</DialogTitle>
            <ProfileAccount />
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}
