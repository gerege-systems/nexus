"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Monitor, Moon, Settings, Sun } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  cn,
} from "@gerege-systems/ui";
import { api } from "@/shell/api";
import { LOCALES, TranslationKey, useI18n } from "@/shared/i18n";
import { ColorMode, useTheme } from "@/shell/theme";
import { WorkspaceDialog } from "@/shell/workspace-dialog";
import { LOGOUT_CARD, LogoutCardBody } from "@/shell/logout-card";
import { isHome } from "@/shell/workspace-kind.mjs";
import { chooseDashboard, useDashboard } from "@/shared/dashboard-choice";

/**
 * Two letters, not one.
 *
 * A single initial is the same letter for most of a Mongolian directory — one
 * mark that says nothing about whose account is open. Two words give a letter
 * each; one word gives its first two.
 */
export function initialsOf(name: string | undefined | null): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0].slice(0, 1) + words[1].slice(0, 1)).toUpperCase();
  return (words[0] || "?").slice(0, 2).toUpperCase();
}

export const MODES: { value: ColorMode; icon: typeof Sun; labelKey: TranslationKey }[] = [
  { value: "light", icon: Sun, labelKey: "appearance.mode.light" },
  { value: "dark", icon: Moon, labelKey: "appearance.mode.dark" },
  { value: "system", icon: Monitor, labelKey: "appearance.mode.system" },
];

export interface UserMenuLink {
  href: string;
  label: string;
  icon: React.ReactNode;
}

/**
 * Account menu in the header. Language and colour mode live here rather than as
 * separate header controls, so the toolbar carries one affordance instead of
 * three.
 *
 * Which workspace you are in, and changing it, is not here: the switcher at
 * the start of the bar (rail mark, sidebar header, top bar, ribbon) owns it on
 * every screen size, and a second copy in this menu only made it longer.
 *
 * A design-system DropdownMenu: outside click, Escape, focus return and arrow
 * keys come from it. So does the height — the panel hangs off the button, and
 * the room it has is what is left *below* that point, not the height of the
 * screen. Capping it at `100dvh` minus a guess, which this once did, put the
 * last rows (sign out among them) past the bottom edge on a phone. Radix
 * measures the actual room from the visual viewport — the one iOS shrinks
 * while its toolbars are up — and hands it over as a CSS variable.
 */
export default function UserMenu({
  user,
  onLogout,
  links,
  subtitle,
  variant = "bar",
  workspace,
  compact = false,
}: {
  user: {
    name?: string;
    email?: string;
    is_admin?: boolean;
    tenant_id?: string;
    tenant_name?: string;
    workspace_kind?: string;
    dashboard?: string;
  } | null;
  onLogout: () => void;
  /** Rows above the preferences; defaults to the workspace's own pair. */
  links?: UserMenuLink[];
  /** A line under the address — the console names the operator's role there. */
  subtitle?: string;
  /** "pill": the v2 bar's — the face, the name and the address in one rounded control. "foot": the same menu from the «Work» sidebar's foot, opening upwards. */
  variant?: "bar" | "pill" | "foot";
  /** The pill's menu names the workspace and offers to change it. */
  workspace?: { name: string; home: boolean; onSwitch: () => void };
  /** Only the face: the pill's for the embed line, the bar's a 48px tile for a phone's bar. */
  compact?: boolean;
}) {
  const { t, locale, setLocale } = useI18n();
  // The menu is where the language is chosen; the account keeps it too, for e-mails and notifications.
  const chooseLocale = (next: typeof locale) => {
    setLocale(next);
    void api.updatePreferences({ locale: next }).catch(() => undefined);
  };
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const workspaceName = isHome({ kind: user?.workspace_kind }) ? t("web.label.my_home") : user?.tenant_name || "";

  const initials = initialsOf(user?.name || user?.email || "G");
  const role =
    subtitle ??
    (user ? t(isHome({ kind: user.workspace_kind }) ? "web.role.owner" : user.is_admin ? "web.role.admin" : "web.role.member") : "");
  const rows = links ?? [
    // One row: «Миний профайл» and «Тохиргоо» had become one screen, so only the settings stay.
    { href: "/account/settings", label: t("web.menu.settings"), icon: <Settings aria-hidden /> },
  ];
  // A preference is something people set twice in a row — try one, compare
  // the other — and a menu that shuts on the first pick makes the second a
  // whole reopening.
  const keepOpen = (event: Event) => event.preventDefault();
  const dashboard = useDashboard(user?.dashboard);
  // The dashboard choice (shared/dashboard-choice). Leaving Custom from the board opens its Classic
  // counterpart; into Custom, the shell moves the Classic dashboards to the board and frames the rest.
  const pickDashboard = (value: "classic" | "custom") => {
    chooseDashboard(value);
    const path = window.location.pathname;
    if (value === "classic" && /^\/board(\/|$)/.test(path))
      window.location.assign(path.startsWith("/board/org") ? "/organisation/dashboard" : "/account/dashboard");
  };
  // Language and colour mode as segments, the design's two rows instead of
  // five: menu items still, so the arrow keys walk them like the rest.
  const segment = (on: boolean) =>
    cn(
      "h-9 min-w-0 flex-1 basis-0 justify-center gap-1 overflow-hidden rounded-full! px-1 text-[13px] [&_svg]:size-3.5 [&_svg]:shrink-0",
      on ? "bg-accent-soft font-bold text-accent-subtle-foreground data-[highlighted]:bg-accent-soft" : "font-semibold text-subtle",
    );
  const avatar = (size: string, dot: string) => (
    <span className={cn("initials relative grid shrink-0 place-items-center", size)}>
      {initials}
      <span aria-hidden className={cn("absolute rounded-full bg-[#0f9e8a]", dot)} />
    </span>
  );

  // Signing out, as on every dashboard (logout-card.tsx), as a menu item.
  const logout = (
    <DropdownMenuItem
      onSelect={onLogout}
      aria-label={t("web.action.logout")}
      className={cn(
        LOGOUT_CARD,
        "mt-1.5",
        // The pill's menu draws its cards alike: the workspace's above, this one; their tiles round, as the face at the top.
        variant === "pill"
          ? "h-[52px] gap-2.5 rounded-[16px]! border border-[var(--tone-line)] p-[5px] [&>span:first-child]:size-10 [&>span:first-child]:rounded-full [&>span:first-child]:border-0"
          : // The bar's: the workspace card's height and tile (UserMenu's head), in the colour of leaving.
            "gap-2.5 rounded-[14px]! border border-[var(--tone-line)] p-[6px] pe-3 [&>span:first-child]:size-9 [&>span:first-child]:rounded-[10px] [&_b]:text-[13px] [&_span>span]:text-[11px]",
      )}
    >
      <LogoutCardBody account={user?.email} />
    </DropdownMenuItem>
  );

  // The «багангүй» design's account menu: who, the workspace with a way to
  // change it, the person's three settings, the mode and the language as
  // small segments, and signing out.
  if (variant === "pill" || variant === "foot") {
    const foot = variant === "foot";
    // A choice as a pill in a white track, the chosen one a soft accent bubble.
    const quick = (on: boolean) =>
      cn(
        "h-9 min-w-0 justify-center gap-1 rounded-full! px-1 text-[13px] [&_svg]:size-[15px]",
        on
          ? "bg-accent-soft font-bold text-accent data-[highlighted]:bg-accent-soft [&_svg]:text-accent"
          : "font-medium text-foreground/80",
      );
    const track = "grid auto-cols-fr grid-flow-col gap-1 rounded-full border border-line bg-surface p-1";
    // Every row as tall as the cards above and below it (52px): one rhythm down the menu.
    const item = "h-[52px] gap-3 rounded-xl px-2.5 text-sm font-semibold text-foreground [&_svg]:size-[17px] [&_svg]:text-subtle";
    const label = "text-[11px] font-bold tracking-[0.06em] text-subtle uppercase";
    return (
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={user?.name || user?.email || undefined}
            className={
              foot
                ? "flex min-h-[52px] w-full items-center gap-2.5 rounded-[10px] p-2 text-start outline-none hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring"
                : compact
                  ? "grid size-10 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  : "group flex items-center gap-2 rounded-full border border-line bg-surface py-[3px] ps-[3px] pe-2.5 text-start text-subtle outline-none hover:border-line-strong hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-accent data-[state=open]:bg-accent-soft"
            }
          >
            <span
              className={cn(
                "grid shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent",
                compact ? "size-8" : "size-[34px]",
                foot && "bg-foreground text-background",
              )}
            >
              {initials}
            </span>
            <span className={cn("min-w-0 flex-col leading-[1.2]", compact ? "hidden" : foot ? "flex flex-1" : "hidden lg:flex")}>
              <b className="max-w-48 truncate text-[13px] text-foreground">{user?.name}</b>
              <small className="max-w-48 truncate text-[11px]">{user?.email}</small>
            </span>
            {compact ? null : <ChevronDown className={cn("size-4 shrink-0", foot && "rotate-180 text-subtle")} aria-hidden />}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align={foot ? "start" : "end"}
          side={foot ? "top" : undefined}
          sideOffset={8}
          className="w-[340px] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto rounded-[18px] border-line-strong p-2 shadow-[0_24px_56px_rgba(15,23,42,0.22)]"
        >
          <div className="flex items-center gap-3 px-2 pt-2 pb-2.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-extrabold text-accent">
              {initials}
            </span>
            <span className="flex min-w-0 flex-col">
              <b className="truncate text-[15px] text-foreground">{user?.name}</b>
              <span className="truncate text-xs text-subtle">{user?.email}</span>
            </span>
          </div>
          {workspace ? (
            <div className="flex flex-col gap-1.5 px-2 pt-1.5 pb-2">
              <span className={label}>{t("web.label.workspace")}</span>
              {/* The workspace as the sidebar's card draws it; the whole card changes it. */}
              <DropdownMenuItem
                onSelect={() => workspace.onSwitch()}
                aria-label={`${workspace.name} — ${t("web.action.switch")}`}
                className="h-[52px] cursor-pointer gap-2.5 rounded-[16px]! border border-accent/30 bg-accent-soft p-[5px] pe-3 transition-[border-color,box-shadow,background-color] data-[highlighted]:border-accent data-[highlighted]:bg-[color-mix(in_srgb,var(--accent)_16%,var(--color-surface))] data-[highlighted]:shadow-sm"
              >
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-xs font-extrabold text-accent"
                >
                  {initialsOf(workspace.name)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className="truncate text-sm leading-[1.2] text-foreground">{workspace.name}</b>
                  <span className="self-start rounded-[5px] bg-surface px-1.5 py-px text-[11px] font-bold text-accent-subtle-foreground">
                    {role}
                  </span>
                </span>
                {/* Says it is a control: the card changes the workspace, it does not only describe it. */}
                <span aria-hidden className="flex shrink-0 items-center gap-0.5 text-xs font-bold text-accent">
                  {t("web.action.switch")}
                  <ChevronRight className="size-4" />
                </span>
              </DropdownMenuItem>
            </div>
          ) : null}
          <DropdownMenuSeparator className="mx-1" />
          {rows.map((row) => (
            <DropdownMenuItem key={row.href} asChild className={item}>
              <Link href={row.href}>
                {row.icon}
                <span className="min-w-0 flex-1 truncate">{row.label}</span>
              </Link>
            </DropdownMenuItem>
          ))}
          {/* Language, mode and board: each a label over a full-width row of named choices. */}
          <div className="flex flex-col gap-1.5 px-2.5 py-1">
            <span className={label}>{t("base.field.language")}</span>
            <span className={track}>
              {LOCALES.map((option) => (
                <DropdownMenuItem
                  key={option.code}
                  role="menuitemradio"
                  aria-checked={locale === option.code}
                  onSelect={(event) => {
                    keepOpen(event);
                    chooseLocale(option.code as typeof locale);
                  }}
                  className={quick(locale === option.code)}
                >
                  {option.label}
                </DropdownMenuItem>
              ))}
            </span>
          </div>
          <div className="flex flex-col gap-1.5 px-2.5 py-1">
            <span className={label}>{t("web.field.theme")}</span>
            <span className={track}>
              {MODES.map(({ value, icon: Icon, labelKey }) => (
                <DropdownMenuItem
                  key={value}
                  role="menuitemradio"
                  aria-checked={theme.mode === value}
                  onSelect={(event) => {
                    keepOpen(event);
                    theme.updateTheme({ mode: value });
                  }}
                  className={quick(theme.mode === value)}
                >
                  <Icon aria-hidden />
                  <span className="truncate">{t(labelKey)}</span>
                </DropdownMenuItem>
              ))}
            </span>
          </div>
          <div className="flex flex-col gap-1.5 px-2.5 py-1">
            <span className={label}>{t("web.field.dashboard")}</span>
            <span className={track}>
              {(["classic", "custom"] as const).map((value) => (
                <DropdownMenuItem
                  key={value}
                  role="menuitemradio"
                  aria-checked={dashboard === value}
                  onSelect={(event) => {
                    keepOpen(event);
                    pickDashboard(value);
                  }}
                  className={quick(dashboard === value)}
                >
                  {value === "classic" ? "Classic" : "Easy"}
                </DropdownMenuItem>
              ))}
            </span>
          </div>
          <DropdownMenuSeparator className="mx-1" />
          {logout}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          {compact ? (
            <button
              type="button"
              aria-label={user?.name || user?.email || undefined}
              className="initials relative grid size-12 shrink-0 place-items-center rounded-2xl! text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {initials}
              <span aria-hidden className="absolute right-1 bottom-1 size-[9px] rounded-full border-2 border-surface bg-[#0f9e8a]" />
            </button>
          ) : (
            <button
              type="button"
              className={cn(
                // A faint blue outline, so the account reads as one control.
                "group flex items-center gap-2.5 rounded-[14px] border border-[#dce5ff] py-1 ps-1 pe-2.5 outline-none dark:border-accent/40",
                "transition-colors duration-[var(--duration-fast)] hover:bg-background-muted data-[state=open]:bg-background-muted",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              )}
            >
              {avatar("size-9 text-xs", "-right-0.5 -bottom-0.5 size-[11px] border-2 border-surface")}
              {/* The whole name, not the first word of it: "Цэнддорж Эрдэнэбат" is
                one name in two parts and cutting it at 9rem said the wrong one. */}
              <span className="hidden min-w-0 flex-col text-start leading-[1.2] md:flex">
                <b className="max-w-60 truncate text-sm text-foreground">{user?.name}</b>
                {role ? <span className="truncate text-xs text-subtle">{role}</span> : null}
              </span>
              <ChevronDown
                className="size-3.5 text-foreground-subtle transition-transform group-data-[state=open]:rotate-180"
                aria-hidden
              />
            </button>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-80 max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[22px] border-[#e3e8f2] p-2 dark:border-line"
        >
          <div className="flex flex-col gap-3 rounded-2xl bg-background-subtle p-3">
            <span className="flex min-w-0 items-center gap-3">
              {avatar("size-[46px] text-[15px]", "-right-[3px] -bottom-[3px] size-[13px] border-[2.5px] border-background-subtle")}
              <span className="flex min-w-0 flex-col gap-0.5">
                <b className="truncate text-[15px] text-foreground">{user?.name}</b>
                {/* Without a workspace card, the role stands under the name. */}
                {role && !user?.tenant_name ? <span className="truncate text-[13px] text-subtle">{role}</span> : null}
              </span>
            </span>
            {user?.tenant_name ? (
              // The workspace as a card that changes it (the phone's account menu draws it the same way).
              <DropdownMenuItem
                onSelect={() => setSwitching(true)}
                aria-label={`${workspaceName} — ${t("web.phone.switch_workspace")}`}
                className="flex min-w-0 items-center gap-2.5 rounded-[14px]! border border-accent/30 bg-accent-soft p-[6px] pe-3 data-[highlighted]:border-accent"
              >
                <span
                  aria-hidden
                  className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-surface text-xs font-extrabold text-accent"
                >
                  {initialsOf(workspaceName)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className="truncate text-[13px] text-foreground">{workspaceName}</b>
                  {role ? (
                    <span className="self-start rounded-[5px] bg-surface px-1.5 py-px text-[11px] font-bold text-accent-subtle-foreground">
                      {role}
                    </span>
                  ) : null}
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
              </DropdownMenuItem>
            ) : null}
          </div>

          {rows.length > 0 && (
            <div className="flex flex-col py-1.5">
              {rows.map((row) => (
                <DropdownMenuItem key={row.href} asChild className="h-[42px] gap-3 rounded-[12px] px-2.5 text-sm font-semibold">
                  <Link href={row.href}>
                    <span
                      aria-hidden
                      className="grid size-[30px] shrink-0 place-items-center rounded-[9px] bg-[#f4f6fa] text-muted dark:bg-background-muted [&_svg]:size-4"
                    >
                      {row.icon}
                    </span>
                    {row.label}
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          )}

          <DropdownMenuSeparator className="mx-1.5" />
          <div className="flex flex-col gap-2 px-1.5 py-2.5">
            <DropdownMenuLabel className="org-faint px-1 py-0 text-[11px] font-extrabold tracking-[0.08em] uppercase">
              {t("base.field.language")}
            </DropdownMenuLabel>
            <div className={"flex min-w-0 gap-1 rounded-full border border-line bg-surface p-1"}>
              {LOCALES.map((option) => (
                <DropdownMenuItem
                  key={option.code}
                  role="menuitemradio"
                  aria-checked={locale === option.code}
                  onSelect={(event) => {
                    keepOpen(event);
                    chooseLocale(option.code as typeof locale);
                  }}
                  className={segment(locale === option.code)}
                >
                  <span className="truncate">{option.label}</span>
                </DropdownMenuItem>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2 px-1.5 pt-1 pb-2.5">
            <DropdownMenuLabel className="org-faint px-1 py-0 text-[11px] font-extrabold tracking-[0.08em] uppercase">
              {t("web.field.theme")}
            </DropdownMenuLabel>
            <div className="flex min-w-0 gap-1 rounded-full border border-line bg-surface p-1">
              {MODES.map(({ value, icon: Icon, labelKey }) => (
                <DropdownMenuItem
                  key={value}
                  role="menuitemradio"
                  aria-checked={theme.mode === value}
                  onSelect={(event) => {
                    keepOpen(event);
                    theme.updateTheme({ mode: value });
                  }}
                  className={segment(theme.mode === value)}
                >
                  <Icon aria-hidden />
                  <span className="truncate">{t(labelKey)}</span>
                </DropdownMenuItem>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2 px-1.5 pt-1 pb-2.5">
            <DropdownMenuLabel className="org-faint px-1 py-0 text-[11px] font-extrabold tracking-[0.08em] uppercase">
              {t("web.field.dashboard")}
            </DropdownMenuLabel>
            <div className="flex min-w-0 gap-1 rounded-full border border-line bg-surface p-1">
              {(["classic", "custom"] as const).map((value) => (
                <DropdownMenuItem
                  key={value}
                  role="menuitemradio"
                  aria-checked={dashboard === value}
                  onSelect={(event) => {
                    keepOpen(event);
                    pickDashboard(value);
                  }}
                  className={segment(dashboard === value)}
                >
                  <span className="truncate">{value === "classic" ? "Classic" : "Easy"}</span>
                </DropdownMenuItem>
              ))}
            </div>
          </div>

          <DropdownMenuSeparator className="mx-1.5" />
          {/* Signing out has one place, the last row, in the colour of leaving. */}
          {logout}
        </DropdownMenuContent>
      </DropdownMenu>
      <WorkspaceDialog open={switching} onOpenChange={setSwitching} current={user?.tenant_id} />
    </>
  );
}
