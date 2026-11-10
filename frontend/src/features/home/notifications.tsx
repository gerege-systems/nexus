"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мэдэгдэл», a tab of «Мессеж»: what the person's apps told them
// (GET /me/notifications) — in a home all of it, in an organisation only what
// that organisation sent (?from=workspace), never another's.

import { ErrorState, Skeleton } from "@gerege-systems/ui";
import { useEffect } from "react";
import { useResource } from "@/shared/hooks/use-resource";
import { useAccess } from "@/shell/access";
import { api, type MyNotification } from "@/shell/api";
import { isHome } from "@/shell/workspace-kind.mjs";
import { NotificationsCard } from "./cards";

export function Notifications() {
  const { me } = useAccess();
  const list = useResource(() => (me ? api.getMyNotifications("", !isHome({ kind: me.workspace_kind })) : Promise.resolve(null)), {
    initial: null as { items: MyNotification[] } | null,
  });
  // Whose they are is known once the session is.
  const reload = list.reload;
  useEffect(() => {
    void reload();
  }, [me, reload]);
  if (list.failed) return <ErrorState variant="generic" onRetry={() => void list.reload()} />;
  if (!list.data) return <Skeleton variant="card" className="h-64" />;
  return (
    <NotificationsCard
      items={list.data.items}
      onItems={(update) => list.setData((page) => page && { ...page, items: update(page.items) })}
      full
      headless
    />
  );
}
