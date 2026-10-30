"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { NotificationsCard } from "@/features/home/cards";
import { useResource } from "@/shared/hooks/use-resource";
import { api, type MyNotification } from "@/shell/api";

/**
 * The organisation's activity beside the person's notifications, as wide as
 * each other — the home's own activity tab, drawn the same way
 * (features/home/person-home). The notifications are the person's: what they
 * were told, here as anywhere.
 */
export function WithNotifications({ children }: { children: React.ReactNode }) {
  const notifications = useResource(
    async () => {
      const answer = await api.getMyNotifications();
      return Array.isArray(answer?.items) ? answer.items : [];
    },
    { initial: null as MyNotification[] | null },
  );
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="min-w-0">{children}</div>
      {notifications.data ? (
        <NotificationsCard items={notifications.data} onItems={(update) => notifications.setData((items) => update(items ?? []))} full />
      ) : null}
    </div>
  );
}
