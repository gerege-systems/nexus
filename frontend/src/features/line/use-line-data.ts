"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type MyNotification } from "@/shell/api";
import { PENDING, type DocumentRecord } from "@/features/documents/shared";

/**
 * What a line's screens show — all of it from the platform's own API, under
 * the session the line already has. Nothing here is invented for the look:
 * a module the workspace has not installed (documents) answers 404 and its
 * section is simply absent (`null`), never filled with sample rows.
 */
export type Me = Awaited<ReturnType<typeof api.getMe>>;
export type Profile = Awaited<ReturnType<typeof api.profile>>;
export type Tenants = Awaited<ReturnType<typeof api.getTenants>>;

export interface LineApp {
  id: string;
  name: string;
  icon: string;
  path: string;
}

type RawMenu = Awaited<ReturnType<typeof api.getMenus>>[number] & { app_icon?: string; app_order?: number };

/**
 * The platform's own screens (backend menu.go, coreapps.PlatformID): its
 * dashboard and settings, not an app a person came to the line for.
 */
const PLATFORM_APP = "nexus.platform";

/** One tile per installed app: its first screen by order, its own name and icon. */
export function appsFromMenus(menus: RawMenu[]): LineApp[] {
  const byApp = new Map<string, RawMenu[]>();
  for (const menu of menus) {
    if (!menu.app_id || !menu.path || menu.app_id === PLATFORM_APP) continue;
    byApp.set(menu.app_id, [...(byApp.get(menu.app_id) ?? []), menu]);
  }
  return [...byApp.entries()]
    .map(([id, items]) => {
      const first = [...items].sort((a, b) => a.order - b.order)[0];
      return {
        app: { id, name: first.app_name || first.label, icon: first.app_icon || first.icon, path: first.path! },
        order: first.app_order ?? 999,
      };
    })
    .sort((a, b) => a.order - b.order)
    .map((one) => one.app);
}

export type LineState = "loading" | "signed-out" | "ready" | "error";

export interface LineData {
  state: LineState;
  error: string;
  me: Me | null;
  profile: Profile | null;
  tenants: Tenants | null;
  unread: number;
  notifications: MyNotification[];
  /** `null` — the documents module is not here for this person. */
  pending: DocumentRecord[] | null;
  apps: LineApp[];
  reload: () => void;
}

const optional = <T>(promise: Promise<T>) => promise.catch(() => null);

export function useLineData(): LineData {
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<Omit<LineData, "reload">>({
    state: "loading",
    error: "",
    me: null,
    profile: null,
    tenants: null,
    unread: 0,
    notifications: [],
    pending: null,
    apps: [],
  });

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const me = await api.getMe();
        const [profile, tenants, unread, notes, docs, menus] = await Promise.all([
          optional(api.profile()),
          optional(api.getTenants()),
          optional(api.getMyUnreadCount()),
          optional(api.getMyNotifications()),
          optional(api.getDocuments({ status: PENDING, limit: 20, contracts: "exclude" })),
          optional(api.getMenus()),
        ]);
        if (!alive) return;
        setData({
          state: "ready",
          error: "",
          me,
          profile,
          tenants,
          unread: unread?.unread ?? 0,
          notifications: notes?.items ?? [],
          pending: (docs?.documents as DocumentRecord[] | undefined) ?? null,
          apps: appsFromMenus((menus ?? []) as RawMenu[]),
        });
      } catch (err) {
        if (!alive) return;
        const status = (err as { status?: number })?.status;
        setData((current) => ({
          ...current,
          state: status === 401 ? "signed-out" : "error",
          error: err instanceof Error ? err.message : "",
        }));
      }
    })();
    return () => {
      alive = false;
    };
  }, [tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { ...data, reload };
}

/** «Бат-Эрдэнэ Дорж» → «Бат-Эрдэнэ Д.» — a public screen shows no more than this. */
export function shortName(name: string | undefined): string {
  const [first, second] = (name ?? "").trim().split(/\s+/);
  return second ? `${first} ${second[0]}.` : (first ?? "");
}

/** «УБ99112233» → «УБ••••33». */
export function maskID(id: string | undefined): string {
  if (!id) return "";
  return id.length <= 4 ? "••••" : `${id.slice(0, 2)}••••${id.slice(-2)}`;
}

export function initials(name: string | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "");
}

/** The person's eID registry number, if an eID identity is linked. */
export function registryNumber(profile: Profile | null): string {
  return profile?.identities.find((one) => one.kind === "eid")?.subject ?? "";
}

const CLOCK = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ulaanbaatar", hour: "2-digit", minute: "2-digit", hour12: false });
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar", month: "2-digit", day: "2-digit" });
const DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar" });

/** 09:42 today, 10.31 before that — Ulaanbaatar time. */
export function shortWhen(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  return DATE.format(at) === DATE.format(new Date()) ? CLOCK.format(at) : DAY.format(at).replace("-", ".");
}

export function isToday(iso: string): boolean {
  const at = new Date(iso);
  return !Number.isNaN(at.getTime()) && DATE.format(at) === DATE.format(new Date());
}

export function clock(at = new Date()): string {
  return CLOCK.format(at);
}

/** Morning / day / evening by the Ulaanbaatar hour — the i18n key. */
export function greetingKey(at = new Date()): string {
  const hour = Number(CLOCK.format(at).slice(0, 2));
  return hour < 12 ? "line.greet.morning" : hour < 18 ? "line.greet.day" : "line.greet.evening";
}
