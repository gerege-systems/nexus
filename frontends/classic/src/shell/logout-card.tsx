"use client";

import { LogOut } from "lucide-react";

import { useI18n } from "@/shared/i18n";

/**
 * Signing out, drawn the way the account menu's head card draws who is signed
 * in: an icon the avatar's size and shape and the word — in the colour of leaving
 * (the address it left under it went, 2026-11-14: the menu's head names the person). One look on every dashboard: the
 * account menu (user-menu.tsx, as a menu item), the phone menu, the settings
 * screens and the embedded settings.
 */
export const LOGOUT_CARD =
  "tone-red flex w-full items-center gap-3 rounded-2xl! bg-[var(--tone-soft)] p-3 text-start text-[var(--tone-ink)] outline-none hover:bg-[var(--tone-line)] focus-visible:ring-2 focus-visible:ring-ring data-[highlighted]:bg-[var(--tone-line)] data-[highlighted]:text-[var(--tone-ink)]";

/** The card's inside: for an element that brings its own behaviour (a menu item). */
export function LogoutCardBody() {
  const { t } = useI18n();
  return (
    <>
      <span
        aria-hidden
        className="grid size-[46px] shrink-0 place-items-center rounded-[30%] border border-[var(--tone-line)] bg-surface [&_svg]:size-5"
      >
        <LogOut />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <b className="truncate text-[15px]">{t("web.action.logout")}</b>
      </span>
    </>
  );
}
