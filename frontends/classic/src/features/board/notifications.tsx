"use client";

/**
 * «Мэдэгдэл» (/board/notifications), the bell's screen in the board: what the apps and
 * organisations told the person, newest first — what asks something of them apart from what only
 * tells — the unread marked, each opened where it points (and read on the way), all read at once.
 * The platform's notifications (GET /me/notifications), paged by the last id.
 */

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff, BellRing, CheckCheck, Hourglass } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { relativeDate } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { openNotificationLink } from "@/shared/open-notification-link";
import { useAccess } from "@/shell/access";
import { api, type MyNotification } from "@/shell/api";
import { isHome } from "@/shell/workspace-kind.mjs";
import { disableWebPush, enableWebPush, webPushState, type WebPushState } from "@/shared/web-push";
import { BoardFrame, initials, useAsks } from "./frame";
import { SideMenu, WithMenu } from "./side-menu";

/**
 * The bell in this browser while no tab is open (Web Push, shared/web-push): on and off. Not drawn where
 * the browser cannot or the deployment has no key; a refusal in the browser says how to undo it.
 */
function BrowserPush() {
  const { locale } = useI18n();
  const mn = locale === "mn";
  const [state, setState] = useState<WebPushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    webPushState().then(setState, () => setState("unavailable"));
  }, []);
  if (state === null || state === "unsupported" || state === "unavailable") return null;
  if (state === "blocked") {
    return (
      <span className="text-[13px] text-subtle">
        {mn ? "Хөтөч мэдэгдэл хаасан — хөтчийн тохиргооноос зөвшөөрнө үү." : "Notifications are blocked in this browser's settings."}
      </span>
    );
  }
  const on = state === "on";
  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={on}
      onClick={async () => {
        setBusy(true);
        try {
          setState(on ? await disableWebPush() : await enableWebPush());
        } catch {
          setState(await webPushState().catch(() => "unavailable" as const));
        } finally {
          setBusy(false);
        }
      }}
      className="flex h-[52px] items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[14px] font-bold disabled:opacity-50 [&>svg]:size-4"
    >
      {on ? <BellRing aria-hidden /> : <BellOff aria-hidden />}
      {on ? (mn ? "Хөтөч дээр: асаалттай" : "In this browser: on") : mn ? "Хөтөч дээр мэдэгдэл авах" : "Notify me in this browser"}
    </button>
  );
}

type Filter = "all" | "asks" | "news";

export function BoardNotifications() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { me, isAdmin } = useAccess();
  const asks = useAsks();
  const [items, setItems] = useState<MyNotification[] | null>(null);
  const [next, setNext] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(async (before = "") => {
    const page = await api.getMyNotifications(before).catch(() => ({ items: [] as MyNotification[], next_cursor: "" }));
    setItems((current) => [...(before ? (current ?? []) : []), ...page.items]);
    setNext(page.next_cursor || "");
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const all = items ?? [];
  const shown = all.filter((n) => filter === "all" || (filter === "asks") === asksSomething(n));
  const unread = all.filter((n) => !n.read_at).length;
  const open = (n: MyNotification) => {
    if (!n.read_at) void api.markNotificationRead(n.id).catch(() => {});
    if (!openNotificationLink(n.link, router.push)) router.push("/account/messages?f=requests");
  };
  const readAll = async () => {
    await api.markAllNotificationsRead().catch(() => {});
    const now = new Date().toISOString();
    setItems((current) => (current ?? []).map((n) => ({ ...n, read_at: n.read_at ?? now })));
  };

  const home = !me || isHome({ kind: me.workspace_kind });
  const count = (f: Filter) => all.filter((n) => f === "all" || (f === "asks") === asksSomething(n)).length;

  return (
    <BoardFrame
      side={home ? "me" : "org"}
      me=""
      waiting={asks?.length ?? 0}
      sub={home ? undefined : `${me?.tenant_name} · ${t(isAdmin ? "board.role.admin" : "board.role.member")}`}
    >
      <WithMenu
        menu={
          <SideMenu
            label={t("board.bell")}
            note={t("board.notes.note")}
            current={filter}
            items={(
              [
                ["all", <Bell key="i" />, "board.notes.all"],
                ["asks", <Hourglass key="i" />, "board.notes.asks"],
                ["news", <CheckCheck key="i" />, "board.notes.news"],
              ] as const
            ).map(([key, icon, label]) => ({
              key,
              href: "#",
              icon,
              label: `${t(label)} · ${count(key)}`,
              onSelect: () => setFilter(key),
            }))}
          />
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto flex flex-col gap-1">
            <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">{t("board.bell")}</h1>
            <span className="text-[13.5px] text-subtle">{t("board.notes.unread", { n: unread })}</span>
          </div>
          <BrowserPush />
          <button
            type="button"
            disabled={!unread}
            onClick={() => void readAll()}
            className="flex h-[52px] items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[14px] font-bold disabled:opacity-50 [&>svg]:size-4"
          >
            <CheckCheck aria-hidden />
            {t("board.notes.read_all")}
          </button>
        </div>

        <section className="overflow-hidden rounded-[18px] border border-line bg-surface">
          {items === null ? (
            <p className="m-0 py-10 text-center text-[13.5px] text-subtle">…</p>
          ) : shown.length === 0 ? (
            <p className="m-0 py-10 text-center text-[13.5px] text-subtle">{t("board.notes.none")}</p>
          ) : (
            shown.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => open(n)}
                className={cn(
                  "flex w-full items-center gap-3.5 border-b border-line px-[22px] py-3.5 text-left last:border-b-0 hover:bg-surface-hover",
                  !n.read_at && "bg-[color-mix(in_srgb,var(--board)_6%,transparent)]",
                )}
              >
                <span className="relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-[11px] font-extrabold text-[var(--board)]">
                  {initials(n.sender || n.app) || "·"}
                  {!n.read_at ? <span aria-hidden className="absolute -top-1 -right-1 size-3 rounded-full bg-[var(--board)]" /> : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className={cn("truncate text-[15px]", n.read_at && "font-semibold")}>{n.title}</b>
                  {n.body ? <span className="line-clamp-1 text-[13.5px] text-subtle">{n.body}</span> : null}
                  {/* Who sent it: an app's code (io.gerege.nexus.core) tells a person nothing. */}
                  {n.sender ? <small className="truncate text-[12.5px] text-subtle">{n.sender}</small> : null}
                </span>
                {asksSomething(n) ? (
                  <span className="tone-amber shrink-0 rounded-lg bg-[var(--tone-soft)] px-2.5 py-1 text-[12px] font-bold text-[var(--tone-ink)]">
                    {t("board.notes.ask")}
                  </span>
                ) : null}
                <small className="w-24 shrink-0 text-right text-[12.5px] text-subtle">{relativeDate(n.created_at, "", locale)}</small>
              </button>
            ))
          )}
        </section>
        {next ? (
          <button
            type="button"
            onClick={() => void load(next)}
            className="flex h-[52px] items-center justify-center self-center rounded-[10px] border border-line bg-surface px-6 text-[14px] font-bold"
          >
            {t("board.notes.more")}
          </button>
        ) : null}
      </WithMenu>
    </BoardFrame>
  );
}
