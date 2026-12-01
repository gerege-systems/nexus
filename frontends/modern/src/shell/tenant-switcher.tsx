"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronsUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { AskToJoinDialog, FoundOrganisationDialog } from "@/portals/me/profile/organisations-section";

import { useI18n } from "@/shared/i18n";
import { TenantChoices, forgetTenants, useTenants } from "@/shell/tenant-choices";

/**
 * Which organisation this is, and the menu that changes it. `panel` fills the
 * sidebar's header (the design system's dual shell keeps the workspace there,
 * level with the top bar); `bar` is the compact trigger the top bar shows
 * below lg, where the panel is off screen.
 */
export function TenantSwitcher({
  current,
  currentName,
  variant = "bar",
  sub,
  still,
  children,
}: {
  current?: string;
  currentName: string;
  variant?: "panel" | "bar" | "mark";
  sub?: string;
  /** panel: the card only, not a control — the rail's mark switches instead. */
  still?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<"join" | "found" | null>(null);
  const { choices, asks, switching, failed, switchTo } = useTenants(open);
  const trigger = useRef<HTMLButtonElement>(null);
  // ⌘⇧0 (Ctrl+Shift+0) opens it from anywhere — the one switcher on screen: the others are display:none.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey || event.code !== "Digit0") return;
      if (!trigger.current?.offsetParent) return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const label = `${currentName} — ${t("web.action.switch_tenant")}`;
  const panel = variant === "panel",
    mark = variant === "mark";
  // The card's name and its line under it (role · members), as the panel's header draws a home's.
  const named = (
    <span className="flex min-w-0 flex-1 flex-col leading-[1.2]">
      {/* An organisation's name at the chosen text size (the person's a step over it, portals/me/board/frame). */}
      <b className="truncate text-[length:var(--fs-text)] leading-[1.25] font-bold text-foreground">{currentName}</b>
      {sub && <span className="truncate text-xs text-subtle">{sub}</span>}
    </span>
  );
  if (panel && still)
    return (
      <div className="flex w-full min-w-0 items-center gap-2.5 p-1.5">
        {children}
        {named}
      </div>
    );
  const show = (which: "join" | "found") => {
    setOpen(false);
    setDialog(which);
  };
  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <button
            ref={trigger}
            type="button"
            aria-label={label}
            title={label}
            data-brand={mark ? "" : undefined}
            className={cn(
              "flex min-w-0 items-center gap-2 rounded-md text-start outline-none",
              panel
                ? // The account menu's trigger in the top bar (UserMenu), the same card: the letters, the name over the role.
                  "group w-full gap-2.5 rounded-[14px] border border-accent-border py-1 ps-1 pe-2.5 dark:border-accent/40"
                : mark
                  ? "size-11 justify-center rounded-[12px]"
                  : "h-11 px-1.5",
              "transition-colors duration-[var(--duration-fast)] hover:bg-background-muted data-[state=open]:bg-background-muted",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            )}
          >
            {children}
            {panel
              ? named
              : !mark && <span className="hidden max-w-56 truncate text-sm font-semibold text-foreground md:block">{currentName}</span>}
            {panel ? (
              <ChevronDown
                className="size-3.5 shrink-0 text-foreground-subtle transition-transform group-data-[state=open]:rotate-180"
                aria-hidden
              />
            ) : (
              !mark && <ChevronsUpDown className="hidden size-4 shrink-0 text-foreground-subtle md:block" aria-hidden />
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="flex w-[22rem] flex-col gap-1 rounded-[22px] border-line p-2 dark:border-line">
          <TenantChoices
            current={current}
            currentSub={sub}
            tenants={choices}
            asks={asks}
            switching={switching}
            failed={failed}
            onChoose={(id) => void switchTo(id)}
            onStay={() => setOpen(false)}
          />
          {/* Somewhere new: ask to join one, or register one's own (the profile's dialogs). */}
          <div className="mt-1 grid grid-cols-2 gap-2 border-t border-line px-1 pt-2.5">
            <Button variant="outline" size="sm" onClick={() => show("join")}>
              {t("me.view.ask_short")}
            </Button>
            <Button variant="outline" size="sm" leadingIcon={<Plus />} onClick={() => show("found")}>
              {t("web.action.new_organisation")}
            </Button>
          </div>
          <p className="org-faint flex items-center justify-between gap-2 px-1.5 pt-1 pb-0.5 text-[11px]">
            <span>
              ↑↓ {t("web.label.keys_choose")} · Enter {t("web.label.keys_switch")}
            </span>
            <span>{t("web.label.keys_anywhere")} ⌘⇧0</span>
          </p>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialog === "join" && <AskToJoinDialog onClose={() => setDialog(null)} onAsked={forgetTenants} />}
      {dialog === "found" && <FoundOrganisationDialog onClose={() => setDialog(null)} />}
    </>
  );
}
