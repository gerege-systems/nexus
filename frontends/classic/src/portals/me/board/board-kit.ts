"use client";

/** What the person's screens (report, its side panel) share, now that the board's own frame is gone. */
import { useEffect, useState } from "react";
import { asksSomething } from "@/shared/notification-asks";
import { api, type MyNotification } from "@/shell/api";

/** A white card: the report's tiles and panels. */
export const card = "rounded-[18px] border border-line bg-surface";

/** The person's notifications that ask something of them, not read yet. */
export function useAsks() {
  const [asks, setAsks] = useState<MyNotification[] | null>(null);
  useEffect(() => {
    api.getMyNotifications().then(
      (r) => setAsks(r.items.filter((n) => asksSomething(n) && !n.read_at)),
      () => setAsks([]),
    );
  }, []);
  return asks;
}

export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
