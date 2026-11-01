"use client";

import { LogOut } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";

/**
 * Signing out, drawn the way the account menu's head card draws who is signed
 * in: an icon the avatar's size and shape, the word, and under it the account
 * it leaves — in the colour of leaving. One look on every dashboard: the
 * account menu (user-menu.tsx, as a menu item), the phone menu, the settings
 * screens and the embedded settings.
 */
export const LOGOUT_CARD =
  "tone-red flex w-full items-center gap-3 rounded-2xl! bg-[var(--tone-soft)] p-3 text-start text-[var(--tone-ink)] outline-none hover:bg-[var(--tone-line)] focus-visible:ring-2 focus-visible:ring-ring data-[highlighted]:bg-[var(--tone-line)] data-[highlighted]:text-[var(--tone-ink)]";

/** The card's inside: for an element that brings its own behaviour (a menu item). */
export function LogoutCardBody({ account }: { account?: string }) {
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
        {account ? <span className="truncate text-[13px] font-medium opacity-80">{account}</span> : null}
      </span>
    </>
  );
}

/** The card as a button. `account` is who is leaving (an e-mail), when known. */
export function LogoutCard({ onClick, account, className }: { onClick: () => void; account?: string; className?: string }) {
  const { t } = useI18n();
  // Named by what it does; the account under the word is what it is seen to leave.
  return (
    <button type="button" onClick={onClick} aria-label={t("web.action.logout")} className={cn(LOGOUT_CARD, className)}>
      <LogoutCardBody account={account} />
    </button>
  );
}
