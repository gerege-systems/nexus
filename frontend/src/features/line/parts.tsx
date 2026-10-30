"use client";

import "@/shared/i18n/apps/documents";
import "./line.css";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Bell, ChevronRight, FileSignature, Inbox } from "lucide-react";
import { api, type MyNotification } from "@/shell/api";
import { getShell, SHELL_METHODS } from "@/shell/shell";
import { useI18n } from "@/shared/i18n";
import { MenuIcon } from "@/shell/icons";
import { SignatureDialog, type DocumentRecord } from "@/features/documents/shared";
import { initials, isToday, shortWhen, type LineApp } from "./use-line-data";

/**
 * Pieces every line's screens share. Each one draws only what the API gave
 * it; an empty list says so in a sentence rather than showing a skeleton forever.
 */

export function Avatar({ name, size = 40 }: { name?: string; size?: number }) {
  return (
    <span className="ln-avatar" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden="true">
      {initials(name) || "·"}
    </span>
  );
}

/**
 * Sign-in for a line: inside a native shell the shell owns it (`auth.reLogin`);
 * in a browser on the line's subdomain it is the web sign-in, coming back here.
 */
export function useSignIn() {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(() => {
    const shell = getShell();
    if (shell) void shell.invoke(SHELL_METHODS.AUTH_RE_LOGIN, {});
    else router.push(`/login?next=${encodeURIComponent(pathname || "/")}`);
  }, [router, pathname]);
}

/** Ends the session; the line decides what to show after. Best effort — the screen moves on either way. */
// The rail's preview of a line (EdgeViews) runs in the viewer's own session:
// a kiosk ending its visit there must not sign them out.
let previewing = false;
export function setPreview(on: boolean) {
  previewing = on;
}

export async function endSession() {
  if (previewing) return;
  await api.logout().catch(() => undefined);
}

/**
 * Seconds left before an idle timeout. Every touch, key or scroll restarts it.
 * `onExpire` runs once per countdown.
 */
export function useIdle(seconds: number, active: boolean, onExpire: () => void) {
  const [left, setLeft] = useState(seconds);
  const last = useRef(Date.now());
  const fired = useRef(false);
  const expire = useRef(onExpire);
  expire.current = onExpire;

  const reset = useCallback(() => {
    last.current = Date.now();
    fired.current = false;
    setLeft(seconds);
  }, [seconds]);

  useEffect(() => {
    if (!active) return;
    reset();
    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart", "wheel"];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    const timer = setInterval(() => {
      const remaining = seconds - Math.floor((Date.now() - last.current) / 1000);
      setLeft(Math.max(remaining, 0));
      if (remaining <= 0 && !fired.current) {
        fired.current = true;
        expire.current();
      }
    }, 1000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [active, seconds, reset]);

  return { left, reset };
}

export function useClock(): string {
  const [now, setNow] = useState("");
  useEffect(() => {
    const tick = () =>
      setNow(
        new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ulaanbaatar", hour: "2-digit", minute: "2-digit", hour12: false }).format(
          new Date(),
        ),
      );
    tick();
    const timer = setInterval(tick, 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** A countdown ring — the kiosk's «Та байна уу?» and its closing screen. */
export function Ring({ value, total, size = 96 }: { value: number; total: number; size?: number }) {
  const r = size / 2 - 6;
  const c = 2 * Math.PI * r;
  return (
    <span className="ln-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ln-soft)" strokeWidth="7" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--ln-alloy)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / total)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <b>{value}</b>
    </span>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <p className="ln-empty">
      <Inbox aria-hidden="true" />
      {text}
    </p>
  );
}

/**
 * Notifications, grouped today / earlier. Opening one marks it read and, when
 * `navigate` is on, follows its link (off inside a shell — §1).
 */
export function NotificationList({ items, navigate, onRead }: { items: MyNotification[]; navigate: boolean; onRead?: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  if (items.length === 0) return <Empty text={t("line.empty.notifications")} />;
  const groups: [string, MyNotification[]][] = [
    [t("line.group.today"), items.filter((n) => isToday(n.created_at))],
    [t("line.group.earlier"), items.filter((n) => !isToday(n.created_at))],
  ];
  const open = (note: MyNotification) => {
    if (!note.read_at)
      void api
        .markNotificationRead(note.id)
        .then(onRead)
        .catch(() => undefined);
    if (navigate && note.link?.startsWith("/")) router.push(note.link);
  };
  return (
    <div className="ln-notes">
      {groups
        .filter(([, list]) => list.length > 0)
        .map(([label, list]) => (
          <section key={label}>
            <h3 className="ln-group">{label}</h3>
            <ul className="ln-list">
              {list.map((note) => (
                <li key={note.id}>
                  <button type="button" className={`ln-row${note.read_at ? "" : " is-unread"}`} onClick={() => open(note)}>
                    <span className="ln-row-icon">
                      <Bell />
                    </span>
                    <span className="ln-row-text">
                      <strong>{note.title}</strong>
                      <small>{note.body}</small>
                    </span>
                    <time className="ln-row-meta">{shortWhen(note.created_at)}</time>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}

/**
 * Documents awaiting a signature in this workspace. With `documents.sign` a row
 * opens the platform's own eID signing dialog — the same one the documents app
 * uses, so the line signs exactly as the app does.
 */
export function PendingList({
  docs,
  canSign,
  onChanged,
  limit,
}: {
  docs: DocumentRecord[];
  canSign: boolean;
  onChanged: () => void;
  limit?: number;
}) {
  const { t } = useI18n();
  const [target, setTarget] = useState<DocumentRecord | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  if (docs.length === 0) return <Empty text={t("line.empty.pending")} />;
  return (
    <>
      {message && (
        <p className={`ln-flash ${message.ok ? "is-ok" : "is-bad"}`} role="status">
          {message.text}
        </p>
      )}
      <ul className="ln-list">
        {docs.slice(0, limit).map((doc) => (
          <li key={doc.id}>
            <button type="button" className="ln-row" disabled={!canSign} onClick={() => setTarget(doc)}>
              <span className="ln-row-icon ln-row-icon--doc">
                <FileSignature />
              </span>
              <span className="ln-row-text">
                <strong>{doc.title}</strong>
                <small>{doc.doc_type}</small>
              </span>
              <span className="ln-row-meta ln-mono">
                {doc.signature_count}/{doc.required_signatures || 1}
              </span>
              {canSign && <ChevronRight className="ln-row-chev" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
      {target && (
        <SignatureDialog
          key={target.id}
          doc={target}
          onClose={() => setTarget(null)}
          onDone={(text) => {
            setTarget(null);
            setMessage({ ok: true, text });
            onChanged();
          }}
          onError={(text) => setMessage({ ok: false, text })}
        />
      )}
    </>
  );
}

/** Installed apps as tiles. `large` is the public terminals' size: ≥ 52px targets. */
export function AppGrid({ apps, large }: { apps: LineApp[]; large?: boolean }) {
  const { t } = useI18n();
  if (apps.length === 0) return <Empty text={t("line.empty.apps")} />;
  return (
    <ul className={`ln-apps${large ? " ln-apps--large" : ""}`}>
      {apps.map((app) => (
        <li key={app.id}>
          <Link href={app.path} className="ln-app">
            <span className="ln-app-icon">
              <MenuIcon name={app.icon} className={large ? "w-7 h-7" : "w-5 h-5"} />
            </span>
            <span className="ln-app-name">{app.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
