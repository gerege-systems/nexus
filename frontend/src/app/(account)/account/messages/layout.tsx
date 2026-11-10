"use client";

import { MESSAGES_TABS } from "@/shared/settings-tabs";
import { TabLinks } from "@/shared/tab-links";
import { useAccess } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";

/** «Мессеж» and the workspace's requests beside it: conversations, Inbox (Ирсэн), Outbox (Илгээсэн), notifications (Мэдэгдэл), and in a home what AI assistants sent (AI-аас ирсэн). */
export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  const { me } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  const tabs = home ? MESSAGES_TABS : MESSAGES_TABS.filter((tab) => tab.href !== "/account/messages/received");
  return (
    <div className="flex w-full flex-col gap-4">
      <TabLinks label="messages.view.title" tabs={tabs} />
      {children}
    </div>
  );
}
