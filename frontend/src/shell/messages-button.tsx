"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Avatar, Popover, PopoverContent, PopoverTrigger, RelativeTime, cn } from "@gerege-systems/ui";
import { MESSAGES_READ, getUnreadMessages, listConversations, type ConversationSummary } from "@/shared/api/messages";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { initialsOf } from "@/shell/user-menu";
import { isHome } from "@/shell/workspace-kind.mjs";

/** How often the badge asks again while the page is open. */
const POLL_MS = 30_000;
const PATH = "/account/messages";
/** How many conversations the popup lists; the rest are on the messenger. */
const SHOWN = 8;

/**
 * «Мессеж» in the header, beside the bell: the badge is the unread count of
 * the messenger, asked every 30 seconds and at once when the messenger marks a
 * conversation read; a hidden tab does not ask at all. Pressed, it opens the
 * newest conversations as the bell opens its notifications; one opens on the
 * messenger (features/messages), and so does «see all».
 */
export default function MessagesButton() {
  const { t } = useI18n();
  const router = useRouter();
  const { me } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<ConversationSummary[] | undefined>();

  useEffect(() => {
    const refresh = () => {
      if (document.hidden) return;
      getUnreadMessages().then(
        (r) => setCount(r.count),
        () => {},
      );
    };
    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    window.addEventListener(MESSAGES_READ, refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(MESSAGES_READ, refresh);
    };
  }, []);

  useEffect(() => {
    if (open) listConversations().then(setList, () => setList([]));
  }, [open]);

  // What a conversation is called, to this reader (as features/messages/messenger titleOf).
  const titleOf = (c: ConversationSummary) =>
    c.kind === "org"
      ? home
        ? c.tenant_name
        : c.citizen_name || c.title
      : c.title ||
        (c.members ?? [])
          .filter((m) => m.id !== me?.id)
          .map((m) => m.name)
          .join(", ");
  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const label = t("messages.view.title");
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          className="relative grid size-[42px] place-items-center rounded-xl border border-line bg-surface text-muted outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-accent data-[state=open]:bg-accent-soft data-[state=open]:text-accent-subtle-foreground"
        >
          <MessageCircle className="size-[18px]" aria-hidden />
          {count > 0 && (
            <span
              data-testid="messages-badge"
              aria-hidden
              className="absolute top-[5px] right-[5px] grid h-4 min-w-4 place-items-center rounded-full bg-danger-solid px-[3px] text-[10px] font-bold text-on-danger"
            >
              {count > 99 ? "99+" : count}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        aria-label={label}
        className="flex max-h-[min(560px,var(--radix-popover-content-available-height))] w-[380px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[18px] border-line-strong p-0 shadow-[0_24px_56px_rgba(15,23,42,0.22)]"
      >
        <div className="flex items-center gap-2 border-b border-background-muted px-4 pt-3.5 pb-2.5">
          <b className="text-base text-foreground">{label}</b>
        </div>
        <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto overscroll-contain p-0">
          {list === undefined ? (
            <li role="status" className="px-4 py-8 text-center text-sm text-subtle">
              {t("web.notifications.loading")}
            </li>
          ) : list.length === 0 ? (
            <li role="status" className="px-4 py-8 text-center text-sm font-semibold text-subtle">
              {t("messages.view.empty")}
            </li>
          ) : (
            list.slice(0, SHOWN).map((c) => {
              const title = titleOf(c);
              const fresh = c.unread > 0;
              return (
                <li key={c.id} className={cn("border-b border-background-muted", fresh && "bg-background-subtle")}>
                  <button
                    type="button"
                    onClick={() => go(`${PATH}?c=${c.id}`)}
                    className="flex w-full items-center gap-2.5 px-4 py-3 text-start outline-none hover:bg-background-subtle focus-visible:bg-background-muted"
                  >
                    <Avatar size="md" fallback={initialsOf(title)} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b className={cn("truncate text-sm text-foreground", fresh ? "font-bold" : "font-medium")}>{title}</b>
                      {c.last_message && <span className="truncate text-xs text-subtle">{c.last_message.body}</span>}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <RelativeTime date={c.last_message_at} className="text-[11px] font-semibold text-subtle" />
                      {fresh && (
                        <span className="grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent">
                          {c.unread > 99 ? "99+" : c.unread}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
        <div className="bg-background-subtle px-4 py-2.5 text-center">
          <button type="button" onClick={() => go(PATH)} className="text-[13px] font-bold text-accent">
            {t("messages.action.see_all")}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
