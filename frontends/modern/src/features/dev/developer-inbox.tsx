"use client";

import { Bell } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { ErrorState } from "@/components/ui/error-state";
import { RelativeTime } from "@/components/ui/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { isSitePath } from "@/shared/notification-asks";
import { openNotificationLink } from "@/shared/open-notification-link";
import { api, type MyNotification } from "@/shell/api";
import { DevPage, DevSide, Label, PrimaryButton, SideAction, SideHint, SideInfo, SideTitle, Table } from "@/features/dev/dev-kit";

/**
 * The developer site's inbox (developer.*): what the person's apps told them,
 * GET /me/notifications on this host — the bell's place here, since the
 * account's own (/account/messages/inbox) is not served on the developer host.
 */
export default function DeveloperInboxPage() {
  const { t } = useI18n();
  const router = useRouter();
  const list = useResource(() => api.getMyNotifications(""), { initial: null as { items: MyNotification[] } | null });
  const [picked, setPicked] = useState("");
  if (list.failed) return <ErrorState variant="generic" onRetry={() => void list.reload()} />;
  if (!list.data) return <Skeleton variant="card" className="h-64" />;

  const items = list.data.items;
  const unread = items.filter((n) => !n.read_at).length;
  const chosen = items.find((n) => n.id === picked);
  const update = (fn: (items: MyNotification[]) => MyNotification[]) => list.setData((page) => page && { ...page, items: fn(page.items) });

  const pick = (id: string) => {
    setPicked(id);
    const item = items.find((n) => n.id === id);
    if (item && !item.read_at) {
      const at = new Date().toISOString();
      update((all) => all.map((n) => (n.id === id ? { ...n, read_at: at } : n)));
      api.markNotificationRead(id).catch(() => {});
    }
  };
  const readAll = () => {
    const at = new Date().toISOString();
    update((all) => all.map((n) => ({ ...n, read_at: n.read_at ?? at })));
    api.markAllNotificationsRead().catch(() => {});
  };

  return (
    <DevPage
      path="/dev/inbox"
      title={t("developer.section.inbox")}
      sub={t("developer.inbox.sub")}
      action={unread > 0 ? <PrimaryButton onClick={readAll}>{t("web.notifications.mark_all_read")}</PrimaryButton> : undefined}
    >
      <Label note={t("developer.inbox.unread", { n: unread })}>
        {t("developer.section.inbox")} · {items.length}
      </Label>
      <Table
        cols={[t("developer.inbox.col_notice"), undefined, t("developer.inbox.col_when"), t("developer.inbox.col_status")]}
        rows={items.map((n) => ({
          id: n.id,
          mark: <Bell className="size-4" aria-hidden />,
          tone: "amber",
          title: n.title,
          sub: n.body,
          c3: <RelativeTime date={n.created_at} />,
          pill: n.read_at ? { tone: "gray", label: t("developer.inbox.read") } : { tone: "amber", label: t("developer.inbox.new") },
        }))}
        picked={picked}
        onPick={pick}
        empty={t("web.notifications.empty")}
      />
      <DevSide>
        {chosen ? (
          <>
            <SideTitle title={chosen.title} sub={chosen.body} />
            <SideInfo
              rows={[
                [t("developer.inbox.col_when"), <RelativeTime key="at" date={chosen.created_at} />],
                ...(chosen.sender ? [[t("developer.inbox.sender"), chosen.sender] as [string, string]] : []),
              ]}
            />
            {chosen.link && isSitePath(chosen.link) ? (
              <SideAction tone="primary" onClick={() => openNotificationLink(chosen.link, router.push)}>
                {t("developer.inbox.open")}
              </SideAction>
            ) : null}
          </>
        ) : (
          <SideHint>{t("developer.inbox.hint")}</SideHint>
        )}
      </DevSide>
    </DevPage>
  );
}
