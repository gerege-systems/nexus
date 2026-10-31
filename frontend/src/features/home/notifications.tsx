"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мэдэгдэл», «Хүсэлт»'s third tab: everything the person's apps told them
// (GET /me/notifications), in any workspace — the card the dashboard's
// «Үйл явдал» used to carry.

import { ErrorState, Skeleton } from "@gerege-systems/ui";
import { useResource } from "@/shared/hooks/use-resource";
import { api, type MyNotification } from "@/shell/api";
import { NotificationsCard } from "./cards";

export function Notifications() {
  const list = useResource(() => api.getMyNotifications(), { initial: null as { items: MyNotification[] } | null });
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
