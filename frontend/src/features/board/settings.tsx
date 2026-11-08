"use client";

/**
 * «Тохиргоо» (/board/org/settings): the organisation's record, its defaults and its door, a menu
 * on the left and the part chosen on the right (the layout of contract.mn's settings). The same
 * fields, API and rights as the core's /settings/general; people, connections and the API keys
 * stay the core's screens, linked from the menu. One save for all of it.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, DoorOpen, KeyRound, Landmark, Link2, RefreshCw, Save, SlidersHorizontal, Users } from "lucide-react";
import { Alert, Select, SelectContent, SelectItem, SelectTrigger, cn } from "@gerege-systems/ui";

import { GROUPS } from "@/features/organisation/organisation-profile";
import { JoinDoor } from "@/features/organisation/join-door";
import { describeError } from "@/shared/api/error";
import { intlChoices } from "@/shared/intl-choices";
import { LOCALES, useI18n, type TranslationKey } from "@/shared/i18n";
import { profileCompleteness, type Organisation } from "@/shared/org-profile";
import { api } from "@/shell/api";
import { useAccess } from "@/shell/permissions";
import { OrgFrame } from "./org";
import { initials } from "./frame";
import { Panel } from "./report";

const DEFAULTS: { key: "timezone" | "locale" | "currency"; label: TranslationKey }[] = [
  { key: "timezone", label: "core.field.timezone" },
  { key: "locale", label: "base.field.language" },
  { key: "currency", label: "core.field.currency" },
];
const input =
  "h-10 w-full rounded-[10px] border border-line bg-surface px-3 text-sm font-semibold text-foreground outline-none placeholder:font-medium placeholder:text-subtle focus-visible:border-[var(--board)] focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-70";
const ghost =
  "flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-bold text-foreground disabled:opacity-60 [&>svg]:size-4";
export const ORG_PARTS = ["profile", "defaults", "door", "access", "integrations", "api"] as const;
export type OrgPart = (typeof ORG_PARTS)[number];
type Part = OrgPart;
/** An administrator's alone: the core's screens refuse anybody else, so the menu does not offer them. */
const ADMIN_ONLY: OrgPart[] = ["door", "access", "integrations", "api"];
const partHref = (part: OrgPart) => (part === "profile" ? "/board/org/settings" : `/board/org/settings/${part}`);
const card = "flex min-w-0 flex-col gap-4 rounded-[18px] border border-line bg-surface p-[22px]";
const primary =
  "flex h-10 items-center gap-2 rounded-[10px] bg-[var(--board)] px-4 text-[13.5px] font-extrabold text-on-accent disabled:opacity-60 [&>svg]:size-4";

/** The part comes from the route; a core screen (people, connections, the API) comes in as children. */
export function SettingsBoard({ part, children }: { part: OrgPart; children?: React.ReactNode }) {
  return (
    <OrgFrame current="manage" enter>
      {({ atHome }) => (atHome ? null : <Settings part={part}>{children}</Settings>)}
    </OrgFrame>
  );
}

function Settings({ part, children }: { part: OrgPart; children?: React.ReactNode }) {
  const { t } = useI18n();
  const { isAdmin } = useAccess();
  const [org, setOrg] = useState<Organisation | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"save" | "sync" | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setOrg((await api.getOrganisation()) as Organisation);
    } catch (err) {
      setMessage({ tone: "danger", text: describeError(err, t) });
    }
  }, [t]);
  useEffect(() => {
    void load();
  }, [load]);

  // One act for the whole screen: only what was touched is sent, and the server merges it.
  const run = async (which: "save" | "sync") => {
    setBusy(which);
    setMessage(null);
    try {
      if (which === "save") await api.updateOrganisation(draft);
      else await api.syncOrganisationFromCore();
      setDraft({});
      await load();
      setMessage({ tone: "success", text: t(which === "save" ? "core.message.saved" : "core.message.core_synced") });
    } catch (err) {
      setMessage({ tone: "danger", text: describeError(err, t) });
    } finally {
      setBusy(null);
    }
  };

  const value = (key: string) => draft[key] ?? ((org as Record<string, unknown> | null)?.[key] as string) ?? "";
  const set = (key: string, next: string) => setDraft((d) => ({ ...d, [key]: next }));
  const progress = org ? profileCompleteness({ ...org, ...draft } as Organisation) : null;
  const changes = Object.keys(draft).length;
  const regNo = value("registration_number");

  const field = (key: string, label: string, placeholder?: string) => (
    <label key={key} className="flex flex-col gap-1.5">
      <span className="text-[13.5px] font-bold">{t(label as TranslationKey)}</span>
      <input
        className={input}
        value={value(key)}
        placeholder={placeholder}
        disabled={!isAdmin}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );
  const [identity, ...rest] = GROUPS;
  const parts: [Part, React.ReactNode, TranslationKey][] = (
    [
      ["profile", <Landmark key="i" />, "board.settings.profile"],
      ["defaults", <SlidersHorizontal key="i" />, "core.group.defaults"],
      ["door", <DoorOpen key="i" />, "board.settings.door"],
      ["access", <Users key="i" />, "board.settings.people"],
      ["integrations", <Link2 key="i" />, "web.settings.tab.integrations"],
      ["api", <KeyRound key="i" />, "board.settings.api"],
    ] as [Part, React.ReactNode, TranslationKey][]
  ).filter(([key]) => isAdmin || !ADMIN_ONLY.includes(key));
  const row = (on: boolean) =>
    cn(
      "flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[14.5px] [&>svg]:size-4",
      on
        ? "bg-[color-mix(in_srgb,var(--board)_12%,transparent)] font-bold text-foreground"
        : "font-semibold text-foreground/80 hover:bg-surface-hover",
    );

  return (
    <div className="grid items-start gap-7 lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-1 lg:sticky lg:top-6">
        <span className="px-3 pb-2 text-[11.5px] font-extrabold tracking-[0.08em] text-subtle uppercase">{t("board.org")}</span>
        {parts.map(([key, icon, label]) => (
          <Link key={key} href={partHref(key)} aria-current={part === key ? "page" : undefined} className={row(part === key)}>
            {icon}
            {t(label)}
          </Link>
        ))}
        <p className="m-0 mt-4 rounded-xl bg-surface-hover p-3 text-[12.5px] leading-normal text-subtle">{t("board.settings.aside")}</p>
      </aside>

      {children ? (
        <div className="min-w-0">{children}</div>
      ) : (
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="m-0 mr-auto text-[28px] font-extrabold tracking-[-0.02em]">{t("board.settings.title")}</h1>
            {isAdmin && part !== "door" ? (
              <span className="flex flex-wrap gap-2">
                {part === "profile" ? (
                  <button
                    type="button"
                    className={ghost}
                    disabled={!regNo || busy !== null}
                    onClick={() => void run("sync")}
                    title={t("core.hint.core_sync")}
                  >
                    <RefreshCw aria-hidden className={cn(busy === "sync" && "animate-spin")} />
                    {t("core.action.core_sync")}
                  </button>
                ) : null}
                <button type="button" className={primary} disabled={!changes || busy !== null} onClick={() => void run("save")}>
                  <Save aria-hidden />
                  {changes ? t("board.settings.save_n", { n: changes }) : t("base.action.save")}
                </button>
              </span>
            ) : null}
          </div>
          {message ? (
            <Alert variant={message.tone} live dismissible onDismiss={() => setMessage(null)}>
              {message.text}
            </Alert>
          ) : null}
          {!isAdmin ? <Alert variant="info">{t("base.message.admin_only_edit")}</Alert> : null}

          {part === "profile" ? (
            <div className="grid gap-4 md:grid-cols-2">
              <section className={card}>
                <div className="flex items-center gap-3.5">
                  <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--board)_14%,transparent)] text-lg font-extrabold text-[var(--board)]">
                    {initials(org?.name) || "·"}
                  </span>
                  <span className="flex min-w-0 flex-col gap-1.5">
                    <b className="truncate text-lg">{org?.name || " "}</b>
                    {regNo ? (
                      <span className="self-start rounded-lg bg-[color-mix(in_srgb,var(--board)_12%,transparent)] px-2.5 py-1 text-[12.5px] font-bold text-[var(--board)]">
                        {t("board.settings.registered")}
                      </span>
                    ) : null}
                  </span>
                </div>
                {identity.fields.map((f) => field(f.key, f.label, f.placeholder))}
              </section>
              {rest.map((group) => (
                <section key={group.title} className={card}>
                  <h2 className="m-0 text-[17px] font-extrabold">{t(group.title as TranslationKey)}</h2>
                  {group.fields.map((f) => field(f.key, f.label, f.placeholder))}
                </section>
              ))}
              <section className={card}>
                <div className="flex items-center justify-between">
                  <h2 className="m-0 text-[17px] font-extrabold">{t("core.profile.completeness")}</h2>
                  <span className="text-[13px] font-bold text-subtle">{progress ? `${progress.percent}%` : ""}</span>
                </div>
                <ul className="m-0 flex list-none flex-col p-0">
                  {progress?.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-2.5 border-b border-line py-2.5 text-[13.5px] last:border-b-0">
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px]",
                          item.done ? "border-[var(--board)] bg-[var(--board)] text-on-accent" : "border-line-strong",
                        )}
                      >
                        {item.done ? <Check className="size-2.5" strokeWidth={3.5} /> : null}
                      </span>
                      <span className={item.done ? "text-subtle" : "font-semibold"}>{t(item.label as TranslationKey)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          ) : null}

          {part === "defaults" ? (
            <Panel title={t("core.group.defaults")} note={t("board.settings.defaults_note")}>
              <div className="grid gap-3 pt-4 md:grid-cols-3">
                {DEFAULTS.map((f) => {
                  const current = value(f.key);
                  const options =
                    f.key === "locale" ? LOCALES.map((l) => ({ value: l.code, label: l.label })) : intlChoices(f.key, current);
                  return (
                    <label key={f.key} className="flex flex-col gap-1.5">
                      <span className="text-[13.5px] font-bold">{t(f.label)}</span>
                      <Select value={current} disabled={!isAdmin} onValueChange={(next) => set(f.key, next)}>
                        <SelectTrigger aria-label={t(f.label)} />
                        <SelectContent className="max-h-72">
                          {options.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                  );
                })}
              </div>
              <p className="m-0 pt-3 text-[12.5px] leading-normal text-subtle">{t("core.profile.defaults_note")}</p>
            </Panel>
          ) : null}

          {part === "door" && org ? (
            isAdmin ? (
              <JoinDoor slug={org.slug} name={org.name} fields={org.join_fields || []} policy={org.join_policy || "on_request"} canManage />
            ) : (
              <Panel title={t("board.settings.door")} empty={t("base.message.admin_only_edit")} />
            )
          ) : null}
        </div>
      )}
    </div>
  );
}
