"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A phone's «Тохиргоо» tab, drawn as iOS's Settings: a large title, then inset groups of rows,
// each a coloured square icon, its name, a count and a chevron. «Тохиргоо» is every place of the workspace
// but the chats — «Самбар», «Үйлчилгээ», the settings' screens and the apps (the desktop sidebar's rows);
// under them the account: the workspace, notifications, the language, the colour mode, signing out.

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Bell, ChevronRight, CircleHelp, LogOut, Search } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { useBrand } from "@/shared/brand-context";
import { LOCALES, useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import type { PhoneMenuGroup } from "@/shell/phone-frame";
import { useOptionalTheme } from "@/shell/theme";
import { initialsOf, MODES } from "@/shell/user-menu";

export const NOTIFICATIONS_HREF = "/account/messages/notifications";
const TONES = ["blue", "teal", "violet", "amber", "sky", "red"];

const group = "m-0 flex list-none flex-col overflow-hidden rounded-[14px] bg-surface p-0";
const heading = "px-4 pb-1.5 text-[13px] text-subtle uppercase";
const rowLook =
  "flex min-h-12 w-full items-center gap-3 ps-4 text-start text-[16px] text-foreground outline-none active:bg-background-muted";

function Icon({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-[var(--tone-ink)] text-on-accent [&_svg]:size-[18px]",
        `tone-${tone}`,
      )}
    >
      {children}
    </span>
  );
}

/** A row's name, its count and the chevron, over a hairline that starts where the name does. */
function Line({ label, end, chevron = true }: { label: ReactNode; end?: ReactNode; chevron?: boolean }) {
  return (
    <span className="flex min-h-12 min-w-0 flex-1 items-center gap-2 border-b border-line pe-3 group-last/row:border-0">
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {end}
      {chevron ? <ChevronRight aria-hidden className="size-5 shrink-0 text-subtle" /> : null}
    </span>
  );
}

function Count({ n }: { n: ReactNode }) {
  return <span className="rounded-full bg-background-muted px-2 font-mono text-[13px] text-subtle">{n}</span>;
}

function Title({ children }: { children: ReactNode }) {
  return <h1 className="m-0 px-1 text-[34px] leading-tight font-bold tracking-tight text-foreground">{children}</h1>;
}

/** «Тохиргоо»: the workspace's places and settings, grouped as the sidebar groups them and searched, then the account. */
export function PhoneSettings({ groups, account }: { groups: PhoneMenuGroup[]; account: AccountProps }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = groups
    .map((g) => ({ ...g, items: g.items.filter((item) => !needle || item.label.toLowerCase().includes(needle)) }))
    .filter((g) => g.items.length);
  let tone = 0;
  return (
    <div className="flex flex-col gap-5 pb-4">
      <Title>{t("web.menu.settings")}</Title>
      <label className="relative">
        <span className="sr-only">{t("base.action.search")}</span>
        <Search aria-hidden className="pointer-events-none absolute top-2.5 left-3 size-[18px] text-subtle" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("base.action.search")}
          className="h-10 w-full rounded-[10px] border-0 bg-background-muted pr-3 pl-10 text-[16px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      {shown.map((g) => (
        <section key={g.heading} className="flex flex-col">
          <h2 className={heading}>{g.heading}</h2>
          <ul className={group}>
            {g.items.map((item) => (
              <li key={item.href} className="group/row">
                <Link href={item.href} aria-current={item.on ? "page" : undefined} className={rowLook}>
                  <Icon tone={TONES[tone++ % TONES.length]}>{item.icon}</Icon>
                  <Line label={item.label} end={item.badge !== undefined ? <Count n={item.badge} /> : undefined} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {shown.length === 0 ? <p className="m-0 py-10 text-center text-sm text-subtle">{t("web.message.search_empty")}</p> : null}
      {/* The account last, as iOS's: the workspace, notifications, language, mode, signing out. */}
      {needle ? null : <PhoneAccount {...account} />}
    </div>
  );
}

type AccountProps = {
  user: { name?: string; email?: string };
  /** As contract.mn's card: a person's own is «Хувийн», as «Хувь хүн», their own initials (`initialsOf`). */
  workspace: { name: string; role: string; initialsOf?: string };
  onSwitchWorkspace: () => void;
  onLogout: () => void;
};

/** The account: the workspace (changed in the frame's dialog), notifications, help, language, mode, signing out. */
function PhoneAccount({ workspace, onSwitchWorkspace, onLogout }: AccountProps) {
  const { t, locale, setLocale } = useI18n();
  const brand = useBrand();
  const theme = useOptionalTheme();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  // Asked again on every page, as the bell did: reading a notification elsewhere lowers it.
  useEffect(() => {
    let live = true;
    api
      .getMyUnreadCount()
      .then((answer) => live && setUnread(answer?.unread ?? 0))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pathname]);
  const segment = (on: boolean) =>
    cn(
      "flex h-8 min-w-0 flex-1 basis-0 items-center justify-center gap-1 rounded-[7px] text-[13px] [&_svg]:size-3.5",
      on ? "bg-surface font-semibold text-foreground shadow-sm" : "text-subtle",
    );

  return (
    <div className="flex flex-col gap-5 pb-4">
      <section className="flex flex-col">
        <h2 className={heading}>{t("web.label.workspace")}</h2>
        <ul className={group}>
          <li className="group/row">
            <button
              type="button"
              onClick={onSwitchWorkspace}
              aria-label={`${workspace.name} — ${t("web.phone.switch_workspace")}`}
              className={rowLook}
            >
              <span
                aria-hidden
                className="grid size-[30px] shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent"
              >
                {initialsOf(workspace.initialsOf ?? workspace.name)}
              </span>
              <Line label={workspace.name} end={<span className="text-[15px] text-subtle">{workspace.role}</span>} />
            </button>
          </li>
          <li className="group/row">
            <Link href={NOTIFICATIONS_HREF} className={rowLook}>
              <Icon tone="red">
                <Bell />
              </Icon>
              <Line label={t("web.notifications.title")} end={unread ? <Count n={unread > 99 ? "99+" : unread} /> : undefined} />
            </Link>
          </li>
          {brand.docsUrl ? (
            <li className="group/row">
              <a href={brand.docsUrl} target="_blank" rel="noopener noreferrer" className={rowLook}>
                <Icon tone="sky">
                  <CircleHelp />
                </Icon>
                <Line label={t("web.menu.help")} end={<ArrowUpRight aria-hidden className="size-4 text-subtle" />} chevron={false} />
              </a>
            </li>
          ) : null}
        </ul>
      </section>

      <section className="flex flex-col">
        <h2 className={heading}>{t("base.field.language")}</h2>
        <div role="radiogroup" aria-label={t("base.field.language")} className="flex gap-0.5 rounded-[9px] bg-background-muted p-0.5">
          {LOCALES.map((option) => (
            <button
              key={option.code}
              type="button"
              role="radio"
              aria-checked={locale === option.code}
              onClick={() => {
                setLocale(option.code as typeof locale);
                // The account keeps it too, for e-mails and notifications.
                void api.updatePreferences({ locale: option.code }).catch(() => undefined);
              }}
              className={segment(locale === option.code)}
            >
              <span className="truncate">{option.label}</span>
            </button>
          ))}
        </div>
      </section>

      {theme ? (
        <section className="flex flex-col">
          <h2 className={heading}>{t("web.field.theme")}</h2>
          <div role="radiogroup" aria-label={t("web.field.theme")} className="flex gap-0.5 rounded-[9px] bg-background-muted p-0.5">
            {MODES.map(({ value, icon: ModeIcon, labelKey }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={theme.mode === value}
                onClick={() => theme.updateTheme({ mode: value })}
                className={segment(theme.mode === value)}
              >
                <ModeIcon aria-hidden />
                <span className="truncate">{t(labelKey)}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <ul className={group}>
        <li>
          <button type="button" onClick={onLogout} className={cn(rowLook, "justify-center ps-0 font-semibold text-danger-text")}>
            <LogOut aria-hidden className="size-[18px]" />
            {t("web.action.logout")}
          </button>
        </li>
      </ul>
    </div>
  );
}
