"use client";

/**
 * The sign-in screen's e-ID button, drawn by the e-ID login widget
 * (public/eid-login.js) — the one script any relying party includes, used
 * here as any other site would use it. This wrapper only loads it, points it
 * at this platform's /auth/eid/* routes, and does what a sign-in does here
 * once it completes.
 */

import { useEffect, useRef } from "react";
import { apiBase } from "@/shared/api/base";
import { resetAccess } from "@/shell/access";
import { type EIDReturnKind, writeEIDSession } from "@/features/auth/eid-session";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";

type Widget = { open: () => void; destroy: () => void };
type EIDLoginGlobal = { mount: (el: HTMLElement, options: Record<string, unknown>) => Widget };
declare global {
  interface Window {
    EIDLogin?: EIDLoginGlobal;
  }
}

let loading: Promise<EIDLoginGlobal> | null = null;
function loadWidget(): Promise<EIDLoginGlobal> {
  if (window.EIDLogin) return Promise.resolve(window.EIDLogin);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/eid-login.js";
    script.async = true;
    script.onload = () => (window.EIDLogin ? resolve(window.EIDLogin) : reject(new Error("eid-login.js did not load")));
    script.onerror = () => {
      loading = null;
      reject(new Error("eid-login.js did not load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

type Props = {
  next: string;
  // Another API's e-ID routes (the console's): its base, the widget's path
  // options, the return page's kind, and what a completed sign-in does.
  api?: string;
  options?: Record<string, unknown>;
  kind?: EIDReturnKind;
  onSuccess?: (result: { operator?: unknown } & Record<string, unknown>) => void;
  // Mounted without its button, for a page that draws its own: `onReady` is
  // handed the widget's open() once it has loaded (again after a remount).
  hidden?: boolean;
  onReady?: (open: () => void) => void;
};

export default function EIDWidget({ next, api, options, kind = "signin", onSuccess, hidden = false, onReady }: Props) {
  const { locale } = useI18n();
  const variant = useBrand().eidButton;
  const host = useRef<HTMLDivElement>(null);
  // Read when the widget calls back, not when it is mounted: a widget is
  // remounted only for what it draws (its language), never for a new
  // return address — a remount closes a dialog somebody is scanning.
  const nextRef = useRef(next),
    doneRef = useRef(onSuccess),
    readyRef = useRef(onReady);
  useEffect(() => {
    nextRef.current = next;
    doneRef.current = onSuccess;
    readyRef.current = onReady;
  }, [next, onSuccess, onReady]);
  const optionsRef = useRef(options);
  useEffect(() => {
    let widget: Widget | null = null,
      gone = false;
    void loadWidget().then((w) => {
      if (gone || !host.current) return;
      widget = w.mount(host.current, {
        variant,
        // This platform's own sign-in can end by registering an organisation
        // (its /me/representations, /me/organisations); another API's cannot,
        // nor a flow with routes of its own (binding an account).
        organisations: kind === "signin" && api === undefined && !optionsRef.current?.pollPath,
        ...optionsRef.current,
        api: api ?? apiBase(),
        lang: locale === "en" ? "en" : "mn",
        // The phone's return page (/auth/eid/callback) finishes a session this
        // browser started, and goes where the sign-in was headed.
        onStart: (session: { session_id: string }) => {
          try {
            writeEIDSession(session.session_id, nextRef.current, kind);
          } catch {
            /* storage blocked */
          }
        },
        onSuccess: (result: { operator?: unknown } & Record<string, unknown>) => {
          if (doneRef.current) return doneRef.current(result);
          resetAccess();
          window.location.assign(nextRef.current);
        },
      });
      const mounted = widget;
      readyRef.current?.(() => mounted.open());
    });
    return () => {
      gone = true;
      widget?.destroy();
    };
  }, [locale, api, kind, variant]);
  // As tall as the buttons beside it in this app's forms (44px).
  return <div ref={host} className="w-full [--eid-btn-h:44px]" hidden={hidden} />;
}
