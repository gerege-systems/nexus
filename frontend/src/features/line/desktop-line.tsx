"use client";

import { useState } from "react";
import { Bell, Check, ChevronDown, FileSignature, Home, LayoutGrid, LogOut, Settings, X } from "lucide-react";
import { api } from "@/shell/api";
import { useShell } from "@/shell/shell";
import { useI18n } from "@/shared/i18n";
import { AppGrid, Avatar, Empty, NotificationList, PendingList, endSession, useSignIn } from "./parts";
import { LocalePicker } from "./locale-picker";
import { greetingKey, registryNumber, maskID, shortWhen, useLineData, type LineData } from "./use-line-data";

type View = "home" | "documents" | "apps" | "settings";

const VIEWS: { id: View; icon: React.ReactNode; label: string }[] = [
  { id: "home", icon: <Home />, label: "line.nav.home" },
  { id: "documents", icon: <FileSignature />, label: "line.nav.documents" },
  { id: "apps", icon: <LayoutGrid />, label: "line.nav.apps" },
  { id: "settings", icon: <Settings />, label: "line.nav.settings" },
];

/**
 * The desk: the person's own workspace at a desk, keyboard at hand.
 *
 * In a browser (desktop.* subdomain) the page draws its own rail and top bar —
 * it is the whole app there. Inside the macOS/Windows shell the rail and the
 * window chrome are the shell's (SHELL_CONTRACT §1), so only a slim view row
 * stays, and platform screens (apps) are not linked from inside it.
 */
export default function DesktopLine() {
  const { t } = useI18n();
  const { shell } = useShell();
  const data = useLineData();
  const signIn = useSignIn();
  const [view, setView] = useState<View>("home");
  const [notesOpen, setNotesOpen] = useState(false);

  if (data.state === "loading")
    return (
      <div className="ln ln--desk ln-center">
        <p className="ln-muted">{t("line.message.loading")}</p>
      </div>
    );
  if (data.state !== "ready") {
    return (
      <div className="ln ln--desk ln-center">
        <div className="ln-signin">
          <p className="ln-kicker">{t("line.desktop.eyebrow")}</p>
          <h1>{t("line.desktop.title")}</h1>
          <p className="ln-muted">{data.state === "error" ? t("line.message.error") : t("line.desktop.signin_lede")}</p>
          <button type="button" className="ln-btn ln-btn--primary" onClick={signIn}>
            {t("line.action.sign_in_eid")}
          </button>
        </div>
      </div>
    );
  }

  const pendingCount = data.pending?.length ?? 0;
  // No documents app in this workspace → no Documents entry at all, not an empty one.
  const views = VIEWS.filter((v) => v.id !== "documents" || data.pending);
  const content = (
    <main className="ln-desk-main">
      {view === "home" && <DeskHome data={data} onView={setView} showApps={!shell} />}
      {view === "documents" && data.pending && (
        <section className="ln-panel">
          <header className="ln-panel-head">
            <h2>{t("line.section.pending")}</h2>
            {pendingCount > 0 && <span className="ln-count">{pendingCount}</span>}
          </header>
          <PendingList docs={data.pending} canSign={can(data, "documents.sign")} onChanged={data.reload} />
        </section>
      )}
      {view === "apps" && (
        <section className="ln-panel">
          <header className="ln-panel-head">
            <h2>{t("line.nav.apps")}</h2>
          </header>
          {shell ? <Empty text={t("line.message.apps_in_shell")} /> : <AppGrid apps={data.apps} />}
        </section>
      )}
      {view === "settings" && <DeskSettings data={data} />}
    </main>
  );

  if (shell) {
    return (
      <div className="ln ln--desk ln--in-shell">
        <nav className="ln-tabs" aria-label={t("line.nav.label")}>
          {views.map((v) => (
            <button key={v.id} type="button" aria-current={view === v.id ? "page" : undefined} onClick={() => setView(v.id)}>
              {t(v.label)}
            </button>
          ))}
        </nav>
        {content}
      </div>
    );
  }

  return (
    <div className="ln ln--desk ln-desk">
      <aside className="ln-rail" aria-label={t("line.nav.label")}>
        <WorkspaceSwitch data={data} />
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            className="ln-rail-item"
            aria-current={view === v.id ? "page" : undefined}
            onClick={() => setView(v.id)}
          >
            <span className="ln-rail-icon">
              {v.icon}
              {v.id === "documents" && pendingCount > 0 && <i className="ln-dot">{pendingCount}</i>}
            </span>
            {t(v.label)}
          </button>
        ))}
        <span className="ln-rail-spacer" />
        <Avatar name={data.me?.name} size={34} />
      </aside>
      <div className="ln-desk-body">
        <header className="ln-topbar">
          <h1>{t(VIEWS.find((v) => v.id === view)!.label)}</h1>
          <button type="button" className="ln-icon-btn" aria-label={t("line.nav.notifications")} onClick={() => setNotesOpen(true)}>
            <Bell />
            {data.unread > 0 && <i className="ln-dot">{data.unread > 9 ? "9+" : data.unread}</i>}
          </button>
        </header>
        {content}
      </div>
      {notesOpen && (
        <div className="ln-drawer-scrim" onClick={() => setNotesOpen(false)}>
          <aside className="ln-drawer" role="dialog" aria-label={t("line.nav.notifications")} onClick={(e) => e.stopPropagation()}>
            <header className="ln-panel-head">
              <h2>{t("line.nav.notifications")}</h2>
              {data.unread > 0 && <span className="ln-count">{data.unread}</span>}
              <span className="ln-grow" />
              {data.unread > 0 && (
                <button type="button" className="ln-link" onClick={() => void api.markAllNotificationsRead().then(data.reload)}>
                  {t("line.action.read_all")}
                </button>
              )}
              <button type="button" className="ln-icon-btn" aria-label={t("line.action.close")} onClick={() => setNotesOpen(false)}>
                <X />
              </button>
            </header>
            <NotificationList items={data.notifications} navigate onRead={data.reload} />
          </aside>
        </div>
      )}
    </div>
  );
}

function can(data: LineData, code: string) {
  return data.me?.is_admin === true || (data.me?.permissions ?? []).includes(code);
}

function DeskHome({ data, onView, showApps }: { data: LineData; onView: (v: View) => void; showApps: boolean }) {
  const { t } = useI18n();
  const first = data.me?.name.split(/\s+/)[0] ?? "";
  return (
    <>
      <header className="ln-hello">
        <p className="ln-kicker">{data.me?.tenant_name}</p>
        <h2>
          {t(greetingKey())}, {first}
        </h2>
      </header>
      <div className="ln-stats">
        {data.pending && (
          <button type="button" className="ln-stat" onClick={() => onView("documents")}>
            <small>{t("line.section.pending")}</small>
            <b>{data.pending.length}</b>
          </button>
        )}
        <div className="ln-stat">
          <small>{t("line.stat.unread")}</small>
          <b>{data.unread}</b>
        </div>
        <div className="ln-stat">
          <small>{t("line.stat.sessions")}</small>
          <b>{data.profile?.active_sessions ?? "—"}</b>
        </div>
      </div>
      <div className="ln-two">
        {data.pending ? (
          <section className="ln-panel">
            <header className="ln-panel-head">
              <h2>{t("line.section.my_queue")}</h2>
            </header>
            <PendingList docs={data.pending} canSign={can(data, "documents.sign")} onChanged={data.reload} limit={5} />
          </section>
        ) : (
          <section className="ln-panel">
            <header className="ln-panel-head">
              <h2>{t("line.nav.notifications")}</h2>
            </header>
            <NotificationList items={data.notifications.slice(0, 5)} navigate={showApps} onRead={data.reload} />
          </section>
        )}
        <section className="ln-panel">
          <header className="ln-panel-head">
            <h2>{t("line.nav.apps")}</h2>
          </header>
          {showApps ? <AppGrid apps={data.apps.slice(0, 9)} /> : <Empty text={t("line.message.apps_in_shell")} />}
        </section>
      </div>
    </>
  );
}

/** Workspace switcher — the person's own and every organisation they belong to. */
function WorkspaceSwitch({ data }: { data: LineData }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const tenants = data.tenants?.tenants ?? [];
  const current = data.tenants?.current;
  const name = data.me?.tenant_name ?? "";
  const pick = async (id: string) => {
    setOpen(false);
    if (id === current) return;
    await api.switchTenant(id).catch(() => undefined);
    data.reload();
  };
  return (
    <div className="ln-ws">
      <button
        type="button"
        className="ln-ws-btn"
        aria-expanded={open}
        aria-label={t("line.ws.switch")}
        onClick={() => setOpen((o) => !o)}
        disabled={tenants.length < 2}
      >
        <span>{name[0] ?? "·"}</span>
        {tenants.length > 1 && <ChevronDown aria-hidden="true" />}
      </button>
      {open && (
        <div className="ln-pop" role="menu">
          <p className="ln-group">{t("line.ws.switch")}</p>
          {tenants.map((one) => (
            <button
              key={one.id}
              type="button"
              role="menuitemradio"
              aria-checked={one.id === current}
              className="ln-pop-item"
              onClick={() => void pick(one.id)}
            >
              <span className="ln-ws-mark">{one.name[0]}</span>
              <span className="ln-row-text">
                <strong>{one.name}</strong>
                <small>{one.kind === "personal" ? t("line.ws.personal") : one.slug}</small>
              </span>
              {one.id === current && <Check aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DeskSettings({ data }: { data: LineData }) {
  const { t } = useI18n();
  const signIn = useSignIn();
  const reg = registryNumber(data.profile);
  return (
    <div className="ln-two">
      <section className="ln-panel">
        <header className="ln-panel-head">
          <h2>{t("line.section.account")}</h2>
        </header>
        <div className="ln-person">
          <Avatar name={data.me?.name} size={52} />
          <div>
            <strong>{data.me?.name}</strong>
            <small>{data.me?.email}</small>
            {reg && (
              <span className="ln-badge is-ok">
                {t("line.state.eid_verified")} · <span className="ln-mono">{maskID(reg)}</span>
              </span>
            )}
          </div>
        </div>
        <dl className="ln-facts">
          <div>
            <dt>{t("line.field.workspace")}</dt>
            <dd>{data.me?.tenant_name}</dd>
          </div>
          <div>
            <dt>{t("line.field.role")}</dt>
            <dd>{data.me?.is_admin ? t("line.state.admin") : t("line.state.member")}</dd>
          </div>
          <div>
            <dt>{t("line.field.organisations")}</dt>
            <dd>{data.profile?.organisations.length ?? "—"}</dd>
          </div>
          <div>
            <dt>{t("line.field.active_sessions")}</dt>
            <dd>{data.profile?.active_sessions ?? "—"}</dd>
          </div>
          {data.profile && (
            <div>
              <dt>{t("line.field.registered_at")}</dt>
              <dd className="ln-mono">{shortWhen(data.profile.created_at)}</dd>
            </div>
          )}
        </dl>
      </section>
      <section className="ln-panel">
        <header className="ln-panel-head">
          <h2>{t("line.section.preferences")}</h2>
        </header>
        <div className="ln-setting">
          <span>{t("line.field.language")}</span>
          <LocalePicker compact />
        </div>
        <button type="button" className="ln-btn ln-btn--danger" onClick={() => void endSession().then(signIn)}>
          <LogOut aria-hidden="true" />
          {t("line.action.sign_out")}
        </button>
      </section>
    </div>
  );
}
