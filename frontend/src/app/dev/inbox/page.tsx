"use client";

import { ErrorState, Skeleton } from "@gerege-systems/ui";
import { NotificationsCard } from "@/features/home/cards";
import { useResource } from "@/shared/hooks/use-resource";
import { api, type MyNotification } from "@/shell/api";

/**
 * The developer site's inbox (developer.*): what the person's apps told them,
 * GET /me/notifications on this host — the bell's place here, since the
 * account's own (/account/messages/inbox) is not served on the developer host.
 */
export default function DeveloperInboxPage() {
  const list = useResource(() => api.getMyNotifications(""), { initial: null as { items: MyNotification[] } | null });
  if (list.failed) return <ErrorState variant="generic" onRetry={() => void list.reload()} />;
  if (!list.data) return <Skeleton variant="card" className="h-64" />;
  return (
    <NotificationsCard
      items={list.data.items}
      onItems={(update) => list.setData((page) => page && { ...page, items: update(page.items) })}
      full
    />
  );
}
