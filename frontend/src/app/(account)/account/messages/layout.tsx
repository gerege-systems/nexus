"use client";

import { MESSAGES_TABS } from "@/shared/settings-tabs";
import { TabLinks } from "@/shared/tab-links";

/** «Мессеж» and the workspace's requests beside it: conversations, Inbox (Ирсэн), Outbox (Илгээсэн), notifications (Мэдэгдэл). */
export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full flex-col gap-4">
      <TabLinks label="messages.view.title" tabs={MESSAGES_TABS} />
      {children}
    </div>
  );
}
