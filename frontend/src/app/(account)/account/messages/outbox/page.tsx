"use client";

import { Outbox } from "@/features/home/outbox";

/** «Мессеж» → «Илгээсэн хүсэлт»: what this workspace asked of others (features/home/outbox). */
export default function MessagesOutboxPage() {
  return <Outbox />;
}
