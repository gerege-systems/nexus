"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { MESSAGES_READ, getUnreadMessages } from "@/shared/api/messages";
import { useI18n } from "@/shared/i18n";

/** How often the badge asks again while the page is open. */
const POLL_MS = 30_000;
const PATH = "/account/messages";

/**
 * «Мессеж» in the header, beside the bell: the badge is the unread count of
 * the messenger, asked every 30 seconds and at once when the messenger marks a
 * conversation read; a hidden tab does not ask at all.
 */
export default function MessagesButton() {
  const { t } = useI18n();
  const [count, setCount] = useState(0);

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

  const label = t("messages.view.title");
  return (
    <Link
      href={PATH}
      aria-label={label}
      title={label}
      className="relative grid size-[42px] place-items-center rounded-xl border border-line bg-surface text-muted outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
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
    </Link>
  );
}
