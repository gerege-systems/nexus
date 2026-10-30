"use client";

import "./mobile.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Flashlight,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  LogOut,
  MonitorSmartphone,
  PenLine,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { api, type MyNotification, type PersonApp } from "@/shell/api";
import { miniappApi, type PublicApp } from "@/features/miniapp/api/miniapp";
import { invokeShell, useShell, SHELL_METHODS } from "@/shell/shell";
import { LOCALES, useI18n } from "@/shared/i18n";
import { MenuIcon } from "@/shell/icons";
import { holds, PERSON_SCREENS } from "@/shared/person-screens";
import { PENDING, useEIDSigning, type DocumentRecord } from "@/features/documents/shared";
import { signedAmount } from "@/features/bank/format";
import { useWallet, WALLET_SLUG } from "@/features/bank/use-wallet";
import { AppIcon } from "@/features/miniapp/parts";
import { AppSheet } from "@/features/miniapp/person/app-sheet";
import { endSession, useSignIn } from "./parts";
import { greetingKey, initials, isToday, maskID, shortName, shortWhen, useLineData, type LineData } from "./use-line-data";

/**
 * Where the line is. It lives in the address (`/?v=…&id=…`) so the native
 * shells can follow it: their bottom bar highlights its tab from the webview's
 * URL and opens a tab by dispatching `gerege:line-view` (or loading `/?v=…`).
 * See native-apps/mobile and docs/SHELL_CONTRACT.md §1b.
 */
type View = "home" | "notifications" | "documents" | "doc" | "wallet" | "apps" | "profile" | "scan";
const VIEWS: View[] = ["home", "notifications", "documents", "doc", "wallet", "apps", "profile", "scan"];
type Place = { view: View; id?: string };

function readPlace(): Place {
  const query = new URLSearchParams(window.location.search);
  const view = query.get("v") as View | null;
  return view && VIEWS.includes(view) ? { view, id: query.get("id") ?? undefined } : { view: "home" };
}

/** Which bottom tab a view belongs to. */
const TAB_OF: Record<View, View> = {
  home: "home",
  notifications: "home",
  profile: "home",
  documents: "documents",
  doc: "documents",
  wallet: "wallet",
  apps: "apps",
  scan: "scan",
};

/** «2 450 000» — the board's grouping, whatever the locale. */
const num = (n: number) => Math.abs(Math.round(n)).toLocaleString("en-US").replace(/,/g, " ");

function can(data: LineData, code: string) {
  return data.me?.is_admin === true || (data.me?.permissions ?? []).includes(code);
}

/**
 * In the hand: one thumb, short visits — approve, check, sign, pay.
 *
 * In a browser (mobile.* subdomain) this draws the whole app, its bottom bar
 * and scanner included. Inside the iOS/Android shell the shell owns sign-in,
 * the lock, the scanner and the bottom bar (the board's screens 01–03, 09, 12);
 * this is the work area between them.
 */
export default function MobileLine() {
  const { t } = useI18n();
  const { shell } = useShell();
  const data = useLineData();
  const [place, setPlace] = useState<Place>({ view: "home" });
  const [personApps, setPersonApps] = useState<PersonApp[] | null>(null);

  const go = useCallback((view: View, id?: string) => {
    const query = view === "home" ? "" : `?v=${view}${id ? `&id=${encodeURIComponent(id)}` : ""}`;
    window.history.pushState(null, "", `${window.location.pathname}${query}`);
    setPlace({ view, id });
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    setPlace(readPlace());
    const onPop = () => setPlace(readPlace());
    const onShell = (event: Event) => {
      const view = (event as CustomEvent<string>).detail as View;
      if (VIEWS.includes(view)) go(view);
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("gerege:line-view", onShell);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("gerege:line-view", onShell);
    };
  }, [go]);

  const back = useCallback(() => {
    if (window.history.length > 1) window.history.back();
    else go("home");
  }, [go]);

  useEffect(() => {
    if (data.state !== "ready") return;
    void api
      .listPersonApps()
      .then((apps) => setPersonApps(Array.isArray(apps) ? apps : []))
      .catch(() => setPersonApps([]));
  }, [data.state, data.me?.tenant_id]);

  // The shell's Баримт tab and the app icon carry the count awaiting a signature.
  const pendingCount = data.pending?.length ?? 0;
  useEffect(() => {
    if (shell && data.state === "ready") void invokeShell(SHELL_METHODS.BADGE_SET, { count: pendingCount });
  }, [shell, data.state, pendingCount]);

  const root = `lm${shell ? " lm--in-shell" : ""}`;
  if (data.state === "loading")
    return (
      <div className={root}>
        <div className="lm-main" style={{ paddingTop: 80 }}>
          <Skeleton />
          <Skeleton />
        </div>
      </div>
    );
  if (data.state !== "ready")
    return (
      <div className={root}>
        <Welcome failed={data.state === "error"} />
      </div>
    );

  const props = { data, go, back, personApps };
  return (
    <div className={root}>
      <main className="lm-main">
        {place.view === "home" && <Home {...props} />}
        {place.view === "notifications" && <Notifications {...props} />}
        {place.view === "documents" && <Documents {...props} />}
        {place.view === "doc" && place.id && <DocView {...props} id={place.id} />}
        {place.view === "wallet" && <WalletView {...props} />}
        {place.view === "apps" && <Apps {...props} />}
        {place.view === "profile" && <Profile {...props} />}
      </main>
      {place.view === "scan" && <Scanner onClose={back} />}
      {!shell && <TabBar active={TAB_OF[place.view]} pending={pendingCount} go={go} t={t} />}
    </div>
  );
}

type ScreenProps = { data: LineData; go: (view: View, id?: string) => void; back: () => void; personApps: PersonApp[] | null };

function TabBar({ active, pending, go, t }: { active: View; pending: number; go: (view: View) => void; t: (key: string) => string }) {
  const tab = (view: View, icon: React.ReactNode, label: string, badge = 0) => (
    <button type="button" className="lm-tbi" aria-current={active === view ? "page" : undefined} onClick={() => go(view)}>
      {icon}
      {badge > 0 && <sup>{badge > 9 ? "9+" : badge}</sup>}
      <em>{t(label)}</em>
    </button>
  );
  return (
    <nav className="lm-tb" aria-label={t("line.nav.label")}>
      {tab("home", <HomeIcon />, "line.nav.home")}
      {tab("documents", <FileText size={23} strokeWidth={1.8} />, "line.nav.documents", pending)}
      <button type="button" className="lm-tbs" aria-current={active === "scan" ? "page" : undefined} onClick={() => go("scan")}>
        <span>
          <QrCode size={24} strokeWidth={2} />
        </span>
        <em>{t("line.m.scan")}</em>
      </button>
      {tab("wallet", <Wallet size={23} strokeWidth={1.8} />, "line.m.wallet")}
      {tab("apps", <LayoutGrid size={23} strokeWidth={1.8} />, "line.nav.apps")}
    </nav>
  );
}

// The board's house: lucide's has a door the tab bar does not.
function HomeIcon() {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </svg>
  );
}

function Skeleton() {
  return (
    <div className="lm-skel" style={{ marginBottom: 12 }}>
      <i />
      <i />
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="lm-empty">{text}</p>;
}

function Avatar({ name, size }: { name?: string; size?: "sm" | "lg" }) {
  return (
    <span className={`lm-av${size ? ` lm-av--${size}` : ""}`} aria-hidden="true">
      {initials(name) || "·"}
    </span>
  );
}

function TopBar({ title, onBack, right }: { title: string; onBack: () => void; right?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <header className="lm-topbar lm-pad">
      <button type="button" className="lm-ib" aria-label={t("line.action.back")} onClick={onBack}>
        <ChevronLeft size={18} />
      </button>
      <h1 className="lm-tt">{title}</h1>
      {right ?? <span className="lm-ib lm-ib--ghost" aria-hidden="true" />}
    </header>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="lm-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="lm-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <i className="lm-grab" aria-hidden="true" />
        <div className="lm-shh">
          <h2>{title}</h2>
          <button type="button" className="lm-ib lm-ib--sm" aria-label={t("line.action.close")} onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

/* ─── 01 · the browser's welcome ─────────────────────────────────────────── */

function Welcome({ failed }: { failed: boolean }) {
  const { t, locale } = useI18n();
  const signIn = useSignIn();
  const [langs, setLangs] = useState(false);
  return (
    <div className="lm-lg">
      <div className="lm-lgtop">
        <span className="lm-mark">
          <ShieldCheck size={22} />
        </span>
        <span className="lm-lgname">
          Гэрэгэ <b>Nexus</b>
        </span>
      </div>
      <h1 className="lm-h1">{t("line.mobile.welcome")}</h1>
      <p className="lm-sub" style={{ marginTop: 6 }}>
        {failed ? t("line.message.error") : t("line.mobile.welcome_lede")}
      </p>
      <button type="button" className="lm-cta" onClick={signIn}>
        <ArrowUpRight size={18} />
        {t("line.action.sign_in_eid")}
      </button>
      <p className="lm-hint2">
        <Smartphone size={14} />
        {t("line.m.eid_hint")}
      </p>
      <div className="lm-lgft">
        <button
          type="button"
          className="lm-ib"
          style={{ width: "auto", padding: "0 10px", gap: 5, display: "inline-flex", alignItems: "center", fontSize: 12, fontWeight: 700 }}
          onClick={() => setLangs(true)}
        >
          <Globe size={15} />
          {LOCALES.find((one) => one.code === locale)?.label}
          <ChevronDown size={14} />
        </button>
      </div>
      {langs && <LanguageSheet onClose={() => setLangs(false)} />}
    </div>
  );
}

function LanguageSheet({ onClose }: { onClose: () => void }) {
  const { t, locale, setLocale, availableLocales } = useI18n();
  return (
    <Sheet title={t("line.field.language")} onClose={onClose}>
      <div className="lm-langs">
        {LOCALES.filter((one) => availableLocales.includes(one.code)).map((one) => (
          <button
            key={one.code}
            type="button"
            lang={one.code}
            aria-pressed={locale === one.code}
            onClick={() => {
              setLocale(one.code);
              onClose();
            }}
          >
            {one.label}
            {locale === one.code && <Check size={16} />}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/* ─── 04 · home ──────────────────────────────────────────────────────────── */

function Home({ data, go, personApps }: ScreenProps) {
  const { t } = useI18n();
  const [wsOpen, setWsOpen] = useState(false);
  const tenants = data.tenants?.tenants ?? [];
  const current = data.tenants?.current;
  // The two the board shows side by side: the personal workspace and the
  // organisation in use (or the first one). The rest are behind the chevron.
  const personal = tenants.find((one) => one.kind === "personal");
  const org = tenants.find((one) => one.id === current && one.kind !== "personal") ?? tenants.find((one) => one.kind !== "personal");
  const pair = [personal, org].filter(Boolean) as typeof tenants;
  const wallet = holds(personApps, WALLET_SLUG);
  const reports = data.apps.find((app) => /report/i.test(app.id) || /report/i.test(app.path));
  const first = data.me?.name.split(/\s+/)[0] ?? "";

  const switchTo = (id: string) => {
    if (id === current) return;
    void api
      .switchTenant(id)
      .catch(() => undefined)
      .then(data.reload);
  };
  const scan = useScanAction(go);

  return (
    <>
      <header className="lm-hhead">
        <button type="button" aria-label={t("line.nav.profile")} onClick={() => go("profile")}>
          <Avatar name={data.me?.name} size="sm" />
        </button>
        <div className="lm-hg">
          <small>{t(greetingKey())}</small>
          <b>{first}</b>
        </div>
        <button type="button" className="lm-ib" aria-label={t("line.nav.notifications")} onClick={() => go("notifications")}>
          <Bell size={18} />
          {data.unread > 0 && <sup>{data.unread > 9 ? "9+" : data.unread}</sup>}
        </button>
      </header>

      {pair.length > 0 && (
        <div className="lm-ws">
          {pair.map((one) => (
            <button key={one.id} type="button" className="lm-wsi" aria-pressed={one.id === current} onClick={() => switchTo(one.id)}>
              {one.kind === "personal" ? <User size={14} /> : <Users size={14} />}
              <span>{one.kind === "personal" ? t("line.ws.personal") : one.name}</span>
            </button>
          ))}
          {tenants.length > pair.length && (
            <button type="button" className="lm-wsx" aria-label={t("line.ws.switch")} onClick={() => setWsOpen(true)}>
              <ChevronDown size={16} />
            </button>
          )}
        </div>
      )}

      <div className="lm-qa">
        {data.pending && (
          <button type="button" onClick={() => go("documents")}>
            <i className="lm-q1">
              <PenLine size={20} />
            </i>
            {t("line.m.sign")}
          </button>
        )}
        {wallet && (
          <button type="button" onClick={() => go("wallet")}>
            <i className="lm-q2">
              <ArrowUpRight size={20} />
            </i>
            {t("line.m.transfer")}
          </button>
        )}
        <button type="button" onClick={scan}>
          <i className="lm-q3">
            <ScanLine size={20} />
          </i>
          {t("line.m.qr_pay")}
        </button>
        {reports && (
          <a href={reports.path}>
            <i className="lm-q4">
              <BarChart3 size={20} />
            </i>
            {reports.name}
          </a>
        )}
      </div>

      {wallet && <MiniBalance onOpen={() => go("wallet")} />}

      {data.pending && (
        <>
          <div className="lm-sech">
            <h2>{t("line.section.todo")}</h2>
            {pendingOf(data) > 0 && <span className="lm-cnt">{pendingOf(data)}</span>}
            <button type="button" className="lm-lnk" onClick={() => go("documents")}>
              {t("line.action.all")}
            </button>
          </div>
          {data.pending.length === 0 ? (
            <Empty text={t("line.empty.pending")} />
          ) : (
            <div className="lm-card">
              {data.pending.slice(0, 3).map((doc) => (
                <button key={doc.id} type="button" className="lm-row" onClick={() => go("doc", doc.id)}>
                  <i className="lm-ti lm-ti--am">
                    <PenLine size={17} />
                  </i>
                  <div>
                    <b>{doc.title}</b>
                    <small>
                      {t("line.m.signature")} · {doc.doc_type} · {shortWhen(doc.created_at)}
                    </small>
                  </div>
                  <ChevronRight size={16} className="lm-cv" />
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {wsOpen && (
        <WorkspaceSheet
          data={data}
          onClose={() => setWsOpen(false)}
          onPick={(id) => {
            setWsOpen(false);
            switchTo(id);
          }}
        />
      )}
    </>
  );
}

const pendingOf = (data: LineData) => data.pending?.length ?? 0;

function WorkspaceSheet({ data, onClose, onPick }: { data: LineData; onClose: () => void; onPick: (id: string) => void }) {
  const { t } = useI18n();
  return (
    <Sheet title={t("line.ws.switch")} onClose={onClose}>
      <div className="lm-langs">
        {(data.tenants?.tenants ?? []).map((one) => (
          <button key={one.id} type="button" aria-pressed={one.id === data.tenants?.current} onClick={() => onPick(one.id)}>
            {one.kind === "personal" ? t("line.ws.personal") : one.name}
            {one.id === data.tenants?.current && <Check size={16} />}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** The wallet's line on the home: the balance, the way to the wallet. */
function MiniBalance({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n();
  const { phase, summary } = useWallet();
  if (phase.kind !== "ready" || !summary) return null;
  return (
    <button type="button" className="lm-minibal" onClick={onOpen}>
      <div>
        <small>{t("line.m.wallet")}</small>
        <b className="mono">{num(summary.balance)} ₮</b>
      </div>
      <span className="lm-lnk">
        {t("line.m.details")}
        <ChevronRight size={14} />
      </span>
    </button>
  );
}

/**
 * QR from a quick action: the shell's camera when it has one (`camera.scan`),
 * the browser's own scanner otherwise. A link to this platform opens here.
 */
function useScanAction(go: (view: View) => void) {
  const { shell } = useShell();
  return useCallback(() => {
    if (!shell?.capabilities?.includes("camera.scan")) return go("scan");
    void invokeShell<{ value: string }>(SHELL_METHODS.CAMERA_SCAN, { formats: ["qr"] }, 120_000).then((result) => {
      if (result.ok) openScanned(result.value.value);
    });
  }, [shell, go]);
}

/** A scanned value: a link on this origin is followed; anything else is returned for showing. */
function openScanned(value: string): string | null {
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin === window.location.origin) {
      window.location.assign(url.pathname + url.search + url.hash);
      return null;
    }
  } catch {
    // Not a URL — shown as text.
  }
  return value;
}

/* ─── 05 · notifications ─────────────────────────────────────────────────── */

type NoteKind = "documents" | "payments" | "other";

function kindOf(note: MyNotification): NoteKind {
  const where = `${note.app} ${note.kind}`.toLowerCase();
  if (/document|sign|contract/.test(where)) return "documents";
  if (/bank|wallet|pay|transfer|invoice/.test(where)) return "payments";
  return "other";
}

function noteIcon(note: MyNotification) {
  const kind = kindOf(note);
  const where = `${note.app} ${note.kind}`.toLowerCase();
  if (kind === "documents")
    return (
      <i className="lm-ti lm-ti--am">
        <PenLine size={17} />
      </i>
    );
  if (kind === "payments")
    return /debit|out|paid/.test(where) ? (
      <i className="lm-ti lm-ti--rd">
        <ArrowUpRight size={17} />
      </i>
    ) : (
      <i className="lm-ti lm-ti--gr">
        <ArrowDownLeft size={17} />
      </i>
    );
  if (/auth|login|session|device|security/.test(where))
    return (
      <i className="lm-ti lm-ti--bl">
        <MonitorSmartphone size={17} />
      </i>
    );
  if (/app|store|update/.test(where))
    return (
      <i className="lm-ti lm-ti--vi">
        <LayoutGrid size={17} />
      </i>
    );
  return (
    <i className="lm-ti lm-ti--bl">
      <Bell size={17} />
    </i>
  );
}

function Notifications({ data, back }: ScreenProps) {
  const { t } = useI18n();
  const { shell } = useShell();
  const [filter, setFilter] = useState<NoteKind | "all">("all");
  const items = data.notifications.filter((note) => filter === "all" || kindOf(note) === filter);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString();
  const groups: [string, MyNotification[]][] = [
    [t("line.group.today"), items.filter((n) => isToday(n.created_at))],
    [t("line.m.yesterday"), items.filter((n) => !isToday(n.created_at) && shortWhen(n.created_at) === shortWhen(yesterday))],
    [t("line.group.earlier"), items.filter((n) => !isToday(n.created_at) && shortWhen(n.created_at) !== shortWhen(yesterday))],
  ];
  const open = (note: MyNotification) => {
    if (!note.read_at)
      void api
        .markNotificationRead(note.id)
        .then(data.reload)
        .catch(() => undefined);
    if (!shell && note.link?.startsWith("/")) window.location.assign(note.link);
  };
  return (
    <>
      <TopBar
        title={t("line.nav.notifications")}
        onBack={back}
        right={
          <button
            type="button"
            className="lm-lnk"
            disabled={data.unread === 0}
            onClick={() => void api.markAllNotificationsRead().then(data.reload)}
          >
            {t("line.m.read")}
          </button>
        }
      />
      <div className="lm-seg lm-pad" role="group">
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
          {t("line.action.all")}
          {data.unread > 0 && <em>{data.unread}</em>}
        </button>
        <button type="button" aria-pressed={filter === "documents"} onClick={() => setFilter("documents")}>
          {t("line.nav.documents")}
        </button>
        <button type="button" aria-pressed={filter === "payments"} onClick={() => setFilter("payments")}>
          {t("line.m.payments")}
        </button>
      </div>
      {items.length === 0 ? (
        <Empty text={t("line.empty.notifications")} />
      ) : (
        groups
          .filter(([, list]) => list.length > 0)
          .map(([label, list]) => (
            <section key={label}>
              <h2 className="lm-grp">{label}</h2>
              {list.map((note) => (
                <button key={note.id} type="button" className={`lm-nt${note.read_at ? "" : " is-un"}`} onClick={() => open(note)}>
                  {noteIcon(note)}
                  <div>
                    <b>{note.title}</b>
                    <small>{note.body}</small>
                  </div>
                  <span className="lm-tm mono">{shortWhen(note.created_at)}</span>
                  {!note.read_at && <i className="lm-dot" aria-label={t("line.m.unread")} />}
                </button>
              ))}
            </section>
          ))
      )}
    </>
  );
}

/* ─── 06 · documents ─────────────────────────────────────────────────────── */

type DocFilter = "PENDING_APPROVAL" | "APPROVED" | "REJECTED";

function useDocuments(status: DocFilter, enabled: boolean) {
  const [docs, setDocs] = useState<DocumentRecord[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setDocs(null);
    void api
      .getDocuments({ status, limit: 50, contracts: "exclude" })
      .then((page) => alive && setDocs((page.documents as DocumentRecord[]) ?? []))
      .catch(() => alive && setDocs([]));
    return () => {
      alive = false;
    };
  }, [status, enabled]);
  return docs;
}

function Documents({ data, go }: ScreenProps) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<DocFilter>(PENDING as DocFilter);
  const [query, setQuery] = useState<string | null>(null);
  const [wsOpen, setWsOpen] = useState(false);
  const fetched = useDocuments(filter, data.pending !== null && filter !== PENDING);
  const docs = filter === PENDING ? data.pending : fetched;
  const shown = (docs ?? []).filter((doc) => !query || doc.title.toLowerCase().includes(query.toLowerCase()));

  if (data.pending === null) {
    return (
      <>
        <header className="lm-lhead lm-pad">
          <h1>{t("line.nav.documents")}</h1>
        </header>
        <Empty text={t("line.m.no_documents_app")} />
      </>
    );
  }
  return (
    <>
      <header className="lm-lhead lm-pad">
        <h1>{t("line.nav.documents")}</h1>
        <button
          type="button"
          className="lm-ib"
          aria-label={t("line.m.search")}
          aria-pressed={query !== null}
          onClick={() => setQuery(query === null ? "" : null)}
        >
          <Search size={18} />
        </button>
      </header>
      {query !== null && (
        <label className="lm-search">
          <Search size={16} />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("line.m.search_documents")} />
        </label>
      )}
      <div className="lm-seg lm-pad" role="group">
        <button type="button" aria-pressed={filter === PENDING} onClick={() => setFilter(PENDING as DocFilter)}>
          {t("line.m.awaiting")}
          {pendingOf(data) > 0 && <em>{pendingOf(data)}</em>}
        </button>
        <button type="button" aria-pressed={filter === "APPROVED"} onClick={() => setFilter("APPROVED")}>
          {t("line.m.finished")}
        </button>
        <button type="button" aria-pressed={filter === "REJECTED"} onClick={() => setFilter("REJECTED")}>
          {t("line.m.rejected")}
        </button>
      </div>
      <div className="lm-wsline lm-pad">
        <Users size={14} />
        {data.me?.tenant_name}
        {(data.tenants?.tenants.length ?? 0) > 1 && (
          <button type="button" className="lm-lnk" onClick={() => setWsOpen(true)}>
            {t("line.m.change")}
          </button>
        )}
      </div>
      {docs === null ? (
        <>
          <Skeleton />
          <Skeleton />
        </>
      ) : shown.length === 0 ? (
        <Empty text={filter === PENDING ? t("line.empty.pending") : t("line.m.no_documents")} />
      ) : (
        shown.map((doc) => <DocCard key={doc.id} doc={doc} onOpen={() => go("doc", doc.id)} />)
      )}
      {wsOpen && (
        <WorkspaceSheet
          data={data}
          onClose={() => setWsOpen(false)}
          onPick={(id) => {
            setWsOpen(false);
            void api
              .switchTenant(id)
              .catch(() => undefined)
              .then(data.reload);
          }}
        />
      )}
    </>
  );
}

function DocState({ doc }: { doc: DocumentRecord }) {
  const { t } = useI18n();
  if (doc.status === "APPROVED")
    return (
      <span className="lm-kd lm-kd--ok">
        <Check size={12} />
        {t("line.m.signed")}
      </span>
    );
  if (doc.status === "REJECTED")
    return (
      <span className="lm-kd lm-kd--bad">
        <X size={12} />
        {t("line.m.rejected")}
      </span>
    );
  return (
    <span className="lm-kd">
      <PenLine size={12} />
      {t("line.m.signature")}
    </span>
  );
}

function Progress({ doc }: { doc: DocumentRecord }) {
  const need = Math.max(doc.required_signatures || 1, doc.signature_count);
  return (
    <span className="lm-prog" aria-label={`${doc.signature_count}/${need}`}>
      {need <= 6 && Array.from({ length: need }, (_, i) => <i key={i} className={i < doc.signature_count ? "y" : ""} />)}
      <em className="mono">
        {doc.signature_count}/{need}
      </em>
    </span>
  );
}

function DocCard({ doc, onOpen }: { doc: DocumentRecord; onOpen: () => void }) {
  return (
    <button type="button" className="lm-dc" onClick={onOpen}>
      <div className="lm-dct">
        <i className="lm-pdf">PDF</i>
        <div>
          <b>{doc.title}</b>
          <small>{doc.doc_type}</small>
        </div>
      </div>
      <div className="lm-dcb">
        <DocState doc={doc} />
        <span className="lm-due mono">
          <Clock size={12} />
          {shortWhen(doc.created_at)}
        </span>
        <Progress doc={doc} />
      </div>
    </button>
  );
}

/* ─── 07 · one document, and its signing sheet ───────────────────────────── */

/** The documents API has no read-by-id; the record is found in the lists the line can see. */
function useDocument(id: string, data: LineData) {
  const cached = data.pending?.find((doc) => doc.id === id) ?? null;
  const [doc, setDoc] = useState<DocumentRecord | null | undefined>(cached ?? undefined);
  useEffect(() => {
    if (cached) {
      setDoc(cached);
      return;
    }
    let alive = true;
    void (async () => {
      for (const status of [PENDING, "APPROVED", "REJECTED"]) {
        const page = await api.getDocuments({ status, limit: 100, contracts: "exclude" }).catch(() => null);
        const hit = (page?.documents as DocumentRecord[] | undefined)?.find((one) => one.id === id);
        if (hit) {
          if (alive) setDoc(hit);
          return;
        }
      }
      if (alive) setDoc(null);
    })();
    return () => {
      alive = false;
    };
  }, [id, cached]);
  return doc;
}

function DocView({ data, back, id }: ScreenProps & { id: string }) {
  const { t } = useI18n();
  const doc = useDocument(id, data);
  const [steps, setSteps] = useState<{ order: number; name: string }[]>([]);
  const [sheet, setSheet] = useState(false);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const signable = doc?.status === PENDING && can(data, "documents.sign");

  useEffect(() => {
    void api
      .getDocumentSteps(id)
      .then((list) => setSteps(Array.isArray(list) ? list : []))
      .catch(() => setSteps([]));
  }, [id]);
  // The board opens the sheet with the document: signing is why a person came.
  useEffect(() => {
    if (signable) setSheet(true);
  }, [signable]);

  return (
    <div className="lm-dv">
      <TopBar title={doc?.title ?? t("line.nav.documents")} onBack={back} />
      {flash && (
        <p className={`lm-toast lm-toast--${flash.ok ? "ok" : "er"}`} role="status">
          {flash.ok ? <Check size={14} /> : <X size={14} />}
          {flash.text}
        </p>
      )}
      {doc === undefined ? (
        <Skeleton />
      ) : doc === null ? (
        <Empty text={t("line.m.document_gone")} />
      ) : (
        <>
          <article className="lm-paper">
            <b>{doc.title}</b>
            <dl>
              <div>
                <dt>{t("line.m.doc_type")}</dt>
                <dd>{doc.doc_type}</dd>
              </div>
              <div>
                <dt>{t("line.m.created")}</dt>
                <dd className="mono">{shortWhen(doc.created_at)}</dd>
              </div>
              <div>
                <dt>{t("line.m.signatures")}</dt>
                <dd className="mono">
                  {doc.signature_count}/{Math.max(doc.required_signatures || 1, doc.signature_count)}
                </dd>
              </div>
              {steps.map((step) => (
                <div key={step.order}>
                  <dt>{t("line.m.step", { n: step.order })}</dt>
                  <dd>{step.name}</dd>
                </div>
              ))}
            </dl>
            {doc.status === "APPROVED" ? (
              <div className="lm-sigbox is-done">
                {t("line.m.signed")}
                {doc.signed_by ? ` · ${doc.signed_by}` : ""}
              </div>
            ) : (
              <div className="lm-sigbox">{t("line.m.sign_here")}</div>
            )}
          </article>
          {signable && (
            <div className="lm-dvfoot">
              <button type="button" className="lm-cta" onClick={() => setSheet(true)}>
                <PenLine size={18} />
                {t("line.m.sign_action")}
              </button>
            </div>
          )}
          {sheet && signable && (
            <SignSheet
              doc={doc}
              data={data}
              onClose={() => setSheet(false)}
              onDone={(text) => {
                setSheet(false);
                setFlash({ ok: true, text });
                data.reload();
              }}
              onError={(text) => setFlash({ ok: false, text })}
            />
          )}
        </>
      )}
    </div>
  );
}

/**
 * The board's sheet, on the platform's eID ceremony (`useEIDSigning`). PIN2 is
 * typed in the eID Mongolia app, never here: the boxes show the verification
 * code the person matches there, and the button hands over to that app.
 */
function SignSheet({
  doc,
  data,
  onClose,
  onDone,
  onError,
}: {
  doc: DocumentRecord;
  data: LineData;
  onClose: () => void;
  onDone: (text: string) => void;
  onError: (text: string) => void;
}) {
  const { t } = useI18n();
  const signing = useEIDSigning({ doc, onDone, onError });
  const { session } = signing;
  useEffect(() => {
    if (session?.device_link_url) window.location.assign(session.device_link_url);
  }, [session?.device_link_url]);
  const code = session?.verification_code.split("") ?? [];
  const minutes = `${Math.floor(signing.secondsLeft / 60)}:${String(signing.secondsLeft % 60).padStart(2, "0")}`;
  return (
    <Sheet title={t("line.m.sign_action")} onClose={onClose}>
      <div className="lm-shdoc">
        <i className="lm-pdf">PDF</i>
        <div>
          <b>{doc.title}</b>
          <small>
            {doc.doc_type} · {data.me?.tenant_name}
          </small>
        </div>
      </div>
      <button type="button" role="radio" className="lm-opt" aria-checked="true">
        <i className="lm-rad" />
        <div>
          <b>{t("line.m.as_person")}</b>
          <small>{shortName(data.me?.name)}</small>
        </div>
      </button>
      {/* The platform signs as a person; an organisation's seal is not a method it has yet. */}
      <button type="button" role="radio" className="lm-opt" aria-checked="false" disabled>
        <i className="lm-rad" />
        <div>
          <b>{t("line.m.as_org")}</b>
          <small>{data.me?.tenant_name}</small>
        </div>
        <Lock size={16} className="lm-cv" />
      </button>
      <span className="lm-lbl">{session ? t("documents.field.verification_code") : "eID PIN2"}</span>
      <div className="lm-pin mono" aria-hidden={!session}>
        {session
          ? code.map((ch, i) => <span key={i}>{ch}</span>)
          : Array.from({ length: 5 }, (_, i) => <span key={i} className={i === 0 ? "cur" : ""} />)}
      </div>
      <p className="lm-pinhint">
        {session ? (
          <>
            <i className="lm-spin" />
            {t("line.m.waiting_eid")}
            {signing.hasDeadline && (
              <span className="mono" style={{ marginLeft: "auto" }}>
                {minutes}
              </span>
            )}
          </>
        ) : (
          t("line.m.pin2_in_app")
        )}
      </p>
      {signing.failure && (
        <p className="lm-toast lm-toast--er" style={{ margin: "0 0 10px" }}>
          {signing.failure}
        </p>
      )}
      {session ? (
        <button type="button" className="lm-cta lm-cta--sec" onClick={signing.cancel}>
          {t("line.m.cancel")}
        </button>
      ) : (
        <button
          type="button"
          className="lm-cta"
          disabled={signing.busy || signing.regNumber.trim().length < 8}
          onClick={() => void signing.start()}
        >
          <PenLine size={18} />
          {t("line.m.sign_action")}
        </button>
      )}
    </Sheet>
  );
}

/* ─── 08 · wallet ────────────────────────────────────────────────────────── */

function WalletView({ personApps }: ScreenProps) {
  const { t } = useI18n();
  const wallet = useWallet();
  const { phase, summary, accounts, recent } = wallet;
  const account = accounts.find((one) => one.status !== "closed");
  const full = PERSON_SCREENS[WALLET_SLUG];
  const header = (
    <header className="lm-lhead lm-pad">
      <h1>{t("line.m.wallet")}</h1>
      {phase.kind === "ready" && (
        <a className="lm-ib" href={full} aria-label={t("line.m.statement")}>
          <Clock size={18} />
        </a>
      )}
    </header>
  );
  if (phase.kind === "loading" || personApps === null)
    return (
      <>
        {header}
        <Skeleton />
        <Skeleton />
      </>
    );
  if (phase.kind === "not_installed") {
    return (
      <>
        {header}
        <Empty text={t("line.m.wallet_not_installed")} />
        <div className="lm-pad" style={{ marginTop: 12 }}>
          <button type="button" className="lm-cta" disabled={wallet.installing} onClick={() => void wallet.install()}>
            <Plus size={18} />
            {t("line.m.install")}
          </button>
        </div>
      </>
    );
  }
  if (phase.kind !== "ready" || !summary)
    return (
      <>
        {header}
        <Empty text={phase.kind === "error" ? phase.message : t("line.m.wallet_off")} />
      </>
    );
  return (
    <>
      {header}
      <section className="lm-bal">
        <div className="lm-balt">
          <small>{t("line.m.total_balance")}</small>
          {account && (
            <span className="mono lm-acc">
              {t("line.m.account")} ···· {account.account_number.slice(-4)}
            </span>
          )}
        </div>
        <b className="mono">
          {num(summary.balance)}
          <em>₮</em>
        </b>
        <div className="lm-balf">
          <span className="lm-chip mono">
            <ArrowDownLeft size={12} />+{num(summary.month.income)}
          </span>
          <span className="lm-chip mono">
            <ArrowUpRight size={12} />−{num(summary.month.expenses)}
          </span>
          <span className="lm-mo">{t("line.m.this_month")}</span>
        </div>
      </section>
      <nav className="lm-wact">
        <a href={full}>
          <i>
            <ArrowUpRight size={18} />
          </i>
          {t("line.m.transfer")}
        </a>
        <a href={full}>
          <i>
            <Plus size={18} />
          </i>
          {t("line.m.top_up")}
        </a>
        <a href="?v=scan">
          <i>
            <ScanLine size={18} />
          </i>
          {t("line.m.qr_pay")}
        </a>
        <a href={full}>
          <i>
            <FileText size={18} />
          </i>
          {t("line.m.statement")}
        </a>
      </nav>
      <div className="lm-sech">
        <h2>{t("line.m.recent")}</h2>
        <a className="lm-lnk" href={full}>
          {t("line.action.all")}
        </a>
      </div>
      {recent.length === 0 ? (
        <Empty text={t("line.m.no_transactions")} />
      ) : (
        <div className="lm-card">
          {recent.slice(0, 5).map((tx) => {
            const amount = signedAmount(tx);
            return (
              <div key={tx.id} className="lm-row">
                {amount >= 0 ? (
                  <i className="lm-ti lm-ti--gr">
                    <ArrowDownLeft size={17} />
                  </i>
                ) : (
                  <i className="lm-ti lm-ti--rd">
                    <ArrowUpRight size={17} />
                  </i>
                )}
                <div>
                  <b>{tx.counterparty?.name || tx.description || tx.kind}</b>
                  <small>
                    {tx.description || tx.kind} · {shortWhen(tx.created_at)}
                  </small>
                </div>
                <span className={`lm-amt mono${amount >= 0 ? " lm-amt--cr" : ""}`}>
                  {amount >= 0 ? "+" : "−"}
                  {num(amount)} ₮
                </span>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ─── 09 · the browser's scanner ─────────────────────────────────────────── */

type Detector = { detect: (source: CanvasImageSource | ImageBitmap) => Promise<{ rawValue: string }[]> };

function newDetector(): Detector | null {
  const Ctor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => Detector }).BarcodeDetector;
  return Ctor ? new Ctor({ formats: ["qr_code"] }) : null;
}

/**
 * The camera and the browser's own `BarcodeDetector` (Chrome on Android). A
 * browser without one says so; inside the shell the native scanner stands here.
 */
function Scanner({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [torch, setTorch] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const detector = useMemo(() => (typeof window === "undefined" ? null : newDetector()), []);

  useEffect(() => {
    if (!detector || !navigator.mediaDevices?.getUserMedia) {
      setProblem(t("line.m.scan_unsupported"));
      return;
    }
    let live: MediaStream | null = null;
    void navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        live = s;
        setStream(s);
      })
      .catch(() => setProblem(t("line.m.camera_denied")));
    return () => live?.getTracks().forEach((track) => track.stop());
  }, [detector, t]);

  useEffect(() => {
    if (!video || !stream || !detector || result) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    let alive = true;
    const tick = async () => {
      if (!alive) return;
      const found = await detector.detect(video).catch(() => []);
      if (found[0]?.rawValue) setResult(openScanned(found[0].rawValue));
      else setTimeout(tick, 250);
    };
    void tick();
    return () => {
      alive = false;
    };
  }, [video, stream, detector, result]);

  const track = stream?.getVideoTracks()[0];
  const canTorch = !!(track?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch;
  const toggleTorch = () => {
    void track
      ?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] })
      .then(() => setTorch(!torch))
      .catch(() => undefined);
  };
  const fromImage = async (file: File | undefined) => {
    if (!file || !detector) return;
    const bitmap = await createImageBitmap(file).catch(() => null);
    const found = bitmap ? await detector.detect(bitmap).catch(() => []) : [];
    if (found[0]?.rawValue) setResult(openScanned(found[0].rawValue));
    else setProblem(t("line.m.no_code"));
  };

  return (
    <div className="lm-cam" role="dialog" aria-modal="true" aria-label={t("line.m.scan")}>
      <div className="lm-camtop">
        <button type="button" className="lm-ib lm-ib--dk" aria-label={t("line.action.close")} onClick={onClose}>
          <X size={18} />
        </button>
        <b>{t("line.m.qr_pay")}</b>
        <button
          type="button"
          className="lm-ib lm-ib--dk"
          aria-label={t("line.m.flash")}
          aria-pressed={torch}
          disabled={!canTorch}
          style={{ opacity: canTorch ? 1 : 0.4 }}
          onClick={toggleTorch}
        >
          <Flashlight size={18} />
        </button>
      </div>
      <div className="lm-vf">
        {stream && <video ref={setVideo} playsInline muted />}
        <i className="lm-c1" />
        <i className="lm-c2" />
        <i className="lm-c3" />
        <i className="lm-c4" />
        {!result && <i className="lm-laser" />}
      </div>
      <p className="lm-camhint">{problem || t("line.m.scan_hint")}</p>
      {detector && (
        <label className="lm-gal">
          <ImageIcon size={15} />
          {t("line.m.from_photo")}
          <input type="file" accept="image/*" onChange={(e) => void fromImage(e.target.files?.[0])} />
        </label>
      )}
      {result && (
        <div className="lm-paycard" role="status">
          <b style={{ fontSize: 14 }}>{t("line.m.scanned")}</b>
          <p className="mono">{result}</p>
          <button type="button" className="lm-cta" onClick={() => void navigator.clipboard?.writeText(result)}>
            <Copy size={17} />
            {t("line.m.copy")}
          </button>
          <button type="button" className="lm-cta lm-cta--sec" style={{ marginTop: 8 }} onClick={() => setResult(null)}>
            {t("line.m.scan_again")}
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── 10 · apps ──────────────────────────────────────────────────────────── */

const TILE = ["lm-a1", "lm-a2", "lm-a3", "lm-a4", "lm-a5", "lm-a6", "lm-a7"];

function Apps({ data, personApps }: ScreenProps) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState("");
  const [minis, setMinis] = useState<PublicApp[] | null>(null);
  const [selected, setSelected] = useState<PublicApp | null>(null);
  const [store, setStore] = useState<PersonApp[]>([]);
  const [busy, setBusy] = useState("");
  useEffect(() => {
    void miniappApi
      .personApps()
      .then((answer) => setMinis(answer.apps || []))
      .catch(() => setMinis([]));
  }, []);
  useEffect(() => setStore((personApps ?? []).filter((app) => !app.installed && app.runnable)), [personApps]);

  const match = (name: string) => !query || name.toLowerCase().includes(query.toLowerCase());
  const mine = data.apps.filter((app) => match(app.name));
  const shownMinis = (minis ?? []).filter((app) => match(app.name));
  const named = (app: PersonApp) => app.translations?.[locale]?.name || app.name;
  const shownStore = store.filter((app) => match(named(app))).slice(0, 3);
  const install = (app: PersonApp) => {
    setBusy(app.slug);
    void api
      .installPersonApp(app.slug)
      .then(() => setStore((all) => all.filter((one) => one.slug !== app.slug)))
      .catch(() => undefined)
      .finally(() => setBusy(""));
  };

  return (
    <>
      <header className="lm-lhead lm-pad">
        <h1>{t("line.nav.apps")}</h1>
      </header>
      <label className="lm-search">
        <Search size={16} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("line.m.search_apps")} />
      </label>
      <div className="lm-sech">
        <h2>{t("line.m.my_apps")}</h2>
      </div>
      <div className="lm-agrid">
        {mine.map((app, i) => (
          <a key={app.id} href={app.path} className="lm-app">
            <i className={TILE[i % TILE.length]}>
              <MenuIcon name={app.icon} className="w-5 h-5" />
            </i>
            <span>{app.name}</span>
          </a>
        ))}
        {!query && (
          <a href="/account/apps" className="lm-app">
            <i className="lm-a0">
              <Plus size={20} />
            </i>
            <span>{t("line.m.add")}</span>
          </a>
        )}
      </div>
      {shownMinis.length > 0 && (
        <>
          <div className="lm-sech">
            <h2>Mini app</h2>
            <a className="lm-lnk" href={PERSON_SCREENS.miniapp}>
              {t("line.action.all")}
            </a>
          </div>
          <div className="lm-mini">
            {shownMinis.slice(0, 4).map((app) => (
              <button key={app.slug} type="button" className="lm-mc" onClick={() => setSelected(app)}>
                <AppIcon name={app.name} iconUrl={app.icon_url} accent={app.accent_color} size={32} />
                <b>{app.name}</b>
                <small>{app.developer_name || app.subtitle}</small>
              </button>
            ))}
          </div>
        </>
      )}
      {shownStore.length > 0 && (
        <>
          <div className="lm-sech">
            <h2>{t("line.m.from_store")}</h2>
          </div>
          {shownStore.map((app) => (
            <div key={app.slug} className="lm-store">
              <AppIcon name={named(app)} iconUrl={app.icon_url} accent="#6B7A99" size={40} />
              <div>
                <b>{named(app)}</b>
                <small>{app.translations?.[locale]?.description || app.description}</small>
              </div>
              <button type="button" className="lm-get" disabled={busy === app.slug} onClick={() => install(app)}>
                {t("line.m.install")}
              </button>
            </div>
          ))}
        </>
      )}
      <AppSheet
        app={selected}
        onClose={() => setSelected(null)}
        onChange={(app) => setMinis((all) => (all ?? []).map((one) => (one.slug === app.slug ? app : one)))}
      />
    </>
  );
}

/* ─── 11 · profile ───────────────────────────────────────────────────────── */

function Profile({ data, back }: ScreenProps) {
  const { t, locale, availableLocales } = useI18n();
  const { shell } = useShell();
  const signIn = useSignIn();
  const [langs, setLangs] = useState(false);
  const eid = data.profile?.identities.find((one) => one.kind === "eid");
  const reg = (typeof eid?.claims?.reg_number === "string" && eid.claims.reg_number) || eid?.subject || "";
  const device = shell ? (shell.platform === "ios" ? t("line.m.this_iphone") : t("line.m.this_android")) : t("line.m.this_browser");
  const others = Math.max((data.profile?.active_sessions ?? 1) - 1, 0);
  // Biometric unlock and push live in the shell's own settings (it owns the lock and the push token).
  const deviceSettings = shell?.capabilities?.includes("shell.pane");
  return (
    <>
      <TopBar title={t("line.nav.profile")} onBack={back} />
      <section className="lm-prof">
        <Avatar name={data.me?.name} size="lg" />
        <div>
          <b>{shortName(data.me?.name)}</b>
          {reg && (
            <small className="mono">
              {t("line.m.registry_short")} {maskID(reg)}
            </small>
          )}
          {eid && (
            <span className="lm-tagok">
              <ShieldCheck size={12} />
              {t("line.state.eid_verified")}
            </span>
          )}
        </div>
      </section>
      <h2 className="lm-sgl">{t("line.m.devices")}</h2>
      <div className="lm-sg">
        <div className="lm-sr">
          <i className="lm-si">{shell ? <Smartphone size={15} /> : <Globe size={15} />}</i>
          <b>{device}</b>
          <span className="lm-now">{t("line.state.active")}</span>
        </div>
        {others > 0 && (
          <div className="lm-sr">
            <i className="lm-si">
              <MonitorSmartphone size={15} />
            </i>
            <b>{t("line.m.other_sessions")}</b>
            <span className="lm-val mono">{others}</span>
          </div>
        )}
      </div>
      <h2 className="lm-sgl">{t("line.section.preferences")}</h2>
      <div className="lm-sg">
        <button type="button" className="lm-sr" onClick={() => setLangs(true)}>
          <i className="lm-si">
            <Globe size={15} />
          </i>
          <b>{t("line.field.language")}</b>
          <span className="lm-val">
            {LOCALES.find((one) => one.code === locale)?.label} · {t("line.m.n_languages", { n: availableLocales.length })}
          </span>
          <ChevronRight size={16} className="lm-cv" />
        </button>
        {deviceSettings && (
          <button type="button" className="lm-sr" onClick={() => void invokeShell(SHELL_METHODS.SHELL_OPEN_PANE, { pane: "settings" })}>
            <i className="lm-si">
              <Settings size={15} />
            </i>
            <b>{t("line.m.device_settings")}</b>
            <span className="lm-val">{t("line.m.device_settings_hint")}</span>
            <ChevronRight size={16} className="lm-cv" />
          </button>
        )}
      </div>
      <div className="lm-sg" style={{ marginTop: 10 }}>
        <button type="button" className="lm-sr lm-sr--dg" onClick={() => void endSession().then(signIn)}>
          <i className="lm-si">
            <LogOut size={15} />
          </i>
          <b>{t("line.action.sign_out")}</b>
          <ChevronRight size={16} className="lm-cv" />
        </button>
      </div>
      {langs && <LanguageSheet onClose={() => setLangs(false)} />}
    </>
  );
}
