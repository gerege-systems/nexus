"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// Changing the workspace, on a computer: a popup in the middle, opened from the profile dropdown's
// «Ажлын орчин» card — the phone's (shell/phone-frame) drawn the same way, as a distribution's
// (contract.mn) does. The person's home and every organisation they belong to; the one they are in, ticked.

import { Check, ChevronRight } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { useTenants } from "@/shell/tenant-choices";
import { initialsOf } from "@/shell/user-menu";

export function WorkspaceDialog({
  open,
  onOpenChange,
  current,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The workspace the session is in. */
  current?: string;
}) {
  const { t } = useI18n();
  const { choices, failed, switchTo } = useTenants(open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent {...keepTypedInput()} className="max-h-[85dvh] w-[calc(100vw-32px)] max-w-md overflow-y-auto rounded-[24px] p-5">
        <DialogHeader>
          <DialogTitle>{t("web.phone.choose_workspace")}</DialogTitle>
        </DialogHeader>
        <p className="m-0 text-sm text-subtle">{t("web.phone.choose_workspace_hint")}</p>
        {failed ? <p className="m-0 text-sm text-danger">{failed}</p> : null}
        <div className="flex flex-col gap-2">
          {[...(choices ?? [])]
            .sort((a, b) => Number(b.kind === "personal") - Number(a.kind === "personal"))
            .map((option) => {
              const personal = option.kind === "personal";
              // As contract.mn's popup (features/contract/focus WorkspaceChoices): «Хувийн» first, an icon each.
              const name = personal ? t("web.label.personal") : option.name;
              const on = option.id === current;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    if (!on) void switchTo(option.id);
                  }}
                  className={cn(
                    "flex min-h-16 items-center gap-3 rounded-2xl border px-3.5 text-start text-foreground",
                    on ? "border-accent-border bg-accent-soft dark:border-accent/40" : "border-line bg-surface hover:bg-background-subtle",
                  )}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full border border-accent-border bg-surface text-[13px] font-extrabold text-accent-subtle-foreground dark:border-accent/40">
                    {initialsOf(name)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <b className="truncate text-[15px] font-bold">{name}</b>
                    <span className="truncate text-xs text-subtle">{personal ? t("web.label.my_home") : option.slug}</span>
                  </span>
                  {on ? (
                    <Check className="size-5 shrink-0 text-accent" aria-hidden />
                  ) : (
                    <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
                  )}
                </button>
              );
            })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
