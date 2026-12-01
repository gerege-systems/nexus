"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Тохиргоо»'s left panel (c4): two groups — «Платформ» (Операторууд · Тохиргоо, түлхүүр · Шинэчлэл, апп · Аудит)
// and «Хэрэглэгчдэд хүрэх» (Зарлал · e-ID холбох өргөдөл · each installed console app) — a row each with its state,
// what is missing yellow. A row opens its own screen in the middle (the screen it always was); «Шинэчлэл, апп» opens
// its three parts as rows under it. What the operator's role may not open is not drawn. The right column's default
// for these screens is SettingsNow.

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AppWindow, ArrowUp, BookOpen, KeyRound, Megaphone, Shield, SlidersHorizontal } from "lucide-react";

import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useWide } from "@/shared/board-side";
import { useI18n } from "@/shared/i18n";
import { MenuIcon } from "@/shell/icons";
import { cp } from "../api";
import { useMay } from "../capabilities";
import { useMenu } from "./context";
import { Eyebrow, NowCard, Others, ReasonDialog, Row, k, type Tone } from "./kit";
import { SETTINGS_ROWS, UPDATE_PARTS, appRows, menuHrefs, under } from "./places";

type State = Record<string, { line: string; tone: Tone }>;

const ICONS: Record<string, ReactNode> = {
  operators: <Shield />,
  config: <SlidersHorizontal />,
  updates: <ArrowUp />,
  audit: <BookOpen />,
  announcements: <Megaphone />,
  rp: <KeyRound />,
};

/** Each row's state line, read once a mount. */
function useStates(): State {
  const { t } = useI18n();
  const [state, setState] = useState<State>({});
  const put = useCallback((id: string, line: string, tone: Tone = "g") => setState((s) => ({ ...s, [id]: { line, tone } })), []);
  useEffect(() => {
    const quiet = () => {};
    cp.operators().then((r) => {
      const waiting = r.operators.filter((o) => !o.enrolled && !o.disabled_at).length;
      put(
        "operators",
        waiting ? t(k("cp.x.s_ops_waiting"), { n: String(waiting) }) : t(k("cp.x.people_n"), { n: String(r.operators.length) }),
        waiting ? "y" : "g",
      );
    }, quiet);
    cp.credentials().then((r) => {
      const missing = (r.credentials ?? []).filter((c) => c.source === "unset").length;
      put("config", missing ? t(k("cp.x.s_keys_missing"), { n: String(missing) }) : t(k("cp.x.s_keys_all")), missing ? "y" : "g");
    }, quiet);
    Promise.all([cp.packages().catch(() => null), cp.coreUpdates().catch(() => null)]).then(([p, u]) => {
      const failed = (p?.packages ?? []).filter((x) => x.status === "FAILED").length;
      if (failed) put("updates", t(k("cp.x.s_pkg_failed"), { n: String(failed) }), "r");
      else if (u?.pending || u?.newer?.length) put("updates", t(k("cp.x.s_new_version")), "y");
      else put("updates", t(k("cp.x.s_current")));
    });
    put("audit", t(k("cp.x.s_audit_line")));
    cp.announcements().then((r) => {
      const now = Date.now();
      const live = (r.announcements ?? []).filter((a) => !a.ends_at || new Date(a.ends_at).getTime() > now).length;
      put("announcements", live ? t(k("cp.x.s_live"), { n: String(live) }) : t(k("cp.x.s_none_live")));
    }, quiet);
    cp.rpApplications("PENDING").then((r) => {
      const n = (r.applications ?? []).length;
      put("rp", n ? t(k("cp.x.s_rp_waiting"), { n: String(n) }) : t(k("cp.x.s_rp_none")), n ? "y" : "g");
    }, quiet);
  }, [put, t]);
  return state;
}

type SettingsRow = { id: string; href: string; group: "platform" | "reach"; name: string; icon: ReactNode };

/** The rows this operator sees, from the menu the core served. */
export function useSettingsRows(): SettingsRow[] {
  const { t } = useI18n();
  const may = useMay();
  const tiles = useMenu();
  const served = menuHrefs(tiles);
  // «Шинэчлэл, апп» stands while any of its parts is served (a menu that could not be read still has the store).
  const href = (r: (typeof SETTINGS_ROWS)[number]) => (r.id === "updates" ? UPDATE_PARTS.find((p) => served.includes(p)) : r.href);
  return [
    ...SETTINGS_ROWS.filter((r) => (!r.menu || served.includes(href(r) ?? "")) && (!r.may || may(r.may))).map((r) => ({
      id: r.id,
      href: href(r) ?? r.href,
      group: r.group,
      name: t(k(`cp.x.s_${r.id}`)),
      icon: ICONS[r.id],
    })),
    ...appRows(tiles).map((a) => ({
      id: `app:${a.href}`,
      href: a.href,
      group: "reach" as const,
      name: a.literal ? a.label : t(k(a.label)),
      icon: <MenuIcon name={a.icon} />,
    })),
  ];
}

const isOn = (path: string, row: SettingsRow) =>
  row.id === "updates" ? UPDATE_PARTS.some((href) => under(path, href)) : under(path, row.href);

export function SettingsList({ title }: { title: string }) {
  const { t } = useI18n();
  const path = usePathname() ?? "";
  const router = useRouter();
  const wide = useWide();
  const rows = useSettingsRows();
  const state = useStates();
  const first = rows[0]?.href;
  useEffect(() => {
    if (wide && path === "/cp/settings" && first) router.replace(first, { scroll: false });
  }, [wide, path, first, router]);
  const group = (g: SettingsRow["group"], heading: string) => {
    const mine = rows.filter((r) => r.group === g);
    if (!mine.length) return null;
    return (
      <>
        <Eyebrow>{heading}</Eyebrow>
        {mine.map((r) => {
          const on = isOn(path, r);
          return (
            <div key={r.id} className="flex flex-col gap-1">
              <Row
                href={r.href}
                on={on}
                icon={r.icon ?? <AppWindow />}
                name={r.name}
                line={state[r.id]?.line ?? (r.id.startsWith("app:") ? t(k("cp.x.s_app")) : "…")}
                tone={state[r.id]?.tone ?? (r.id.startsWith("app:") ? "g" : "n")}
              />
            </div>
          );
        })}
      </>
    );
  };
  return (
    <>
      <h2 className="m-0 px-1 text-[length:var(--t-20)] font-extrabold text-foreground">{title}</h2>
      <div className="flex flex-col gap-2">
        {group("platform", t(k("cp.x.g_platform")))}
        {group("reach", t(k("cp.x.g_reach")))}
      </div>
    </>
  );
}

/**
 * «Шинэчлэл, апп»'s three parts — the core, the packages, the App Store — as tabs over its screen in the middle panel
 * (docs/FRONTEND_MODERN.md: a screen's categories are tabs in its panel, never a menu under a menu row).
 */
export function UpdateTabs() {
  const { t } = useI18n();
  const path = usePathname() ?? "";
  const served = useSettingsRows().length ? UPDATE_PARTS : [];
  if (!UPDATE_PARTS.some((href) => under(path, href))) return null;
  const label: Record<string, string> = {
    "/cp/ops/updates": t(k("cp.x.part_core")),
    "/cp/ops/packages": t(k("cp.x.part_packages")),
    "/cp/apps": t(k("cp.x.part_store")),
  };
  return (
    <nav aria-label={t(k("cp.x.part_core"))} className="mb-5 flex w-fit gap-1 rounded-[12px] bg-muted p-1">
      {served.map((href) => (
        <Link
          key={href}
          href={href}
          aria-current={under(path, href) ? "page" : undefined}
          className={cn(
            "flex h-10 items-center rounded-[9px] px-4 text-[length:var(--t-14)] whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            under(path, href)
              ? "bg-surface font-extrabold text-foreground shadow-sm"
              : "font-semibold text-muted-foreground hover:text-foreground",
          )}
        >
          {label[href] ?? href}
        </Link>
      ))}
    </nav>
  );
}

/** «Одоо» for a Тохиргоо screen that draws none itself: what the section is for, and its «Бусад». */
export function SettingsNow() {
  const { t } = useI18n();
  const may = useMay();
  const path = usePathname() ?? "";
  const rows = useSettingsRows();
  const row = rows.find((r) => isOn(path, r));
  const [pop, setPop] = useState("");
  const [ref, setRef] = useState("main");
  if (!row) return null;
  const id = row.id.startsWith("app:") ? "app" : row.id;
  const updates = id === "updates";
  return (
    <>
      <NowCard tone="calm" title={row.name} text={t(k(`cp.x.s_${id}_now`))} />
      {updates ? (
        <Others
          items={[
            ...(may("settings.write") ? [{ id: "sync", label: t(k("cp.x.catalog_sync")), onClick: () => setPop("sync") }] : []),
            ...(may("deploy.trigger")
              ? [{ id: "deploy", label: t(k("cp.action.deploy")), red: true, onClick: () => setPop("deploy") }]
              : []),
          ]}
        />
      ) : null}
      {pop === "sync" ? (
        <ReasonDialog
          calm
          title={t(k("cp.x.catalog_q"))}
          text={t(k("cp.x.catalog_text"))}
          yes={t(k("cp.x.catalog_sync"))}
          onYes={(reason) => cp.syncCatalog(reason)}
          onClose={() => setPop("")}
        />
      ) : null}
      {pop === "deploy" ? (
        <ReasonDialog
          title={t(k("cp.action.deploy"))}
          text={t(k("cp.hint.deploy"))}
          yes={t(k("cp.action.deploy"))}
          onYes={async (reason) => {
            const { url } = await cp.deploy(ref.trim() || "main", reason);
            window.open(url, "_blank", "noopener");
          }}
          onClose={() => setPop("")}
        >
          <Field>
            <FieldLabel htmlFor="cpx-ref">{t(k("cp.x.deploy_ref"))}</FieldLabel>
            <Input id="cpx-ref" value={ref} onChange={(e) => setRef(e.target.value)} spellCheck={false} />
          </Field>
        </ReasonDialog>
      ) : null}
    </>
  );
}
