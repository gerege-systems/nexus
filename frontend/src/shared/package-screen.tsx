"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A package app's screen, mounted in the shell rather than framed: the
 * package serves an ES module at /api/v1/apps/<slug>/ui/entry.js exporting
 * mount(element, context) and returning its unmount (docs/PACKAGES.md).
 *
 * The module runs on this origin with the shell's trust — the same as a
 * compiled module's screens — which is why a package reaches a deployment only
 * through the App Store's review.
 *
 * A slug with no package behind it is an app whose screens are still to be
 * built (a blueprint's menu entry): «coming soon».
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Alert, Spinner } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { request } from "@/shared/api/request";
import { Clock3, Construction, Sparkles } from "lucide-react";

export type PackageContext = {
  slug: string;
  locale: string;
  theme: "light" | "dark";
  /** The path under /apps/<slug> with its query, "/" at the app's root. */
  path: string;
  /** Moves the shell to a path under the app. */
  navigate: (path: string) => void;
  /** Called with the new path when the shell moves within the app. */
  onPathChange: (listener: (path: string) => void) => () => void;
  /** Where the app's own API is: fetch(apiBase + "/…") with the session. */
  apiBase: string;
};

type Entry = { mount?: (element: HTMLElement, context: PackageContext) => (() => void) | void };

const colorScheme = () => (document.documentElement.classList.contains("dark") ? "dark" : "light");

/**
 * A package's screen at `sub` (the path under /apps/<slug>, with its query),
 * mounted here: on its own page, or inside the platform's Inbox and Outbox
 * (MenuDefinition.Place).
 */
export function PackageScreen({ slug, sub, missing }: { slug: string; sub: string; missing?: ReactNode }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const listeners = useRef(new Set<(path: string) => void>());
  const [state, setState] = useState<"loading" | "open" | "error" | "missing">("loading");
  const current = useRef(sub);

  // Mounted once per app and language; a move within the app is told to it
  // rather than tearing it down.
  useEffect(() => {
    let cancelled = false;
    let unmount: (() => void) | void;
    const subscribed = listeners.current;
    const base = `/api/v1/apps/${encodeURIComponent(slug)}`;
    const context: PackageContext = {
      slug,
      locale,
      theme: colorScheme(),
      path: current.current,
      navigate: (to) => router.push(`/apps/${slug}${to.startsWith("/") ? to : "/" + to}`),
      onPathChange: (listener) => {
        subscribed.add(listener);
        return () => subscribed.delete(listener);
      },
      apiBase: `${base}/api`,
    };
    setState("loading");
    import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${base}/ui/entry.js`)
      .then((entry: Entry) => {
        if (cancelled) return;
        if (!host.current || typeof entry.mount !== "function") throw new Error("no mount");
        unmount = entry.mount(host.current, context);
        setState("open");
      })
      .catch(async () => {
        const found = await request<Response>(`${base}/ui/entry.js`, { base: "", method: "HEAD", as: "response" })
          .then((r) => r.status !== 404)
          .catch(() => true);
        if (!cancelled) setState(found ? "error" : "missing");
      });
    return () => {
      cancelled = true;
      subscribed.clear();
      if (typeof unmount === "function") unmount();
    };
  }, [slug, locale, router]);

  useEffect(() => {
    if (current.current === sub) return;
    current.current = sub;
    listeners.current.forEach((listener) => listener(sub));
  }, [sub]);

  return (
    <>
      {state === "loading" && (
        <div className="flex items-center gap-2 p-6 text-sm text-muted">
          <Spinner /> {t("web.package.opening")}
        </div>
      )}
      {state === "error" && (
        <div className="p-6">
          <Alert variant="danger" live>
            {t("web.package.error")}
          </Alert>
        </div>
      )}
      {state === "missing" && missing}
      {state === "missing" && !missing && <ComingSoon app={slug} feature={sub.split(/[/?]/)[1] || slug} />}
      <div ref={host} hidden={state !== "open"} />
    </>
  );
}

function title(value: string) {
  return decodeURIComponent(value)
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function ComingSoon({ app, feature }: { app: string; feature: string }) {
  const { t } = useI18n();
  return (
    <div className="w-full min-h-[calc(100dvh-8rem)] grid place-items-center">
      <section className="w-full max-w-3xl bg-surface border border-line rounded-lg p-8 sm:p-12 text-center relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1 bg-accent" />
        <div className="mx-auto w-16 h-16 rounded-lg bg-accent-soft text-accent grid place-items-center mb-6">
          <Construction className="w-8 h-8" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          {title(app)} · {t("web.view.roadmap")}
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-semibold text-foreground">{title(feature)}</h1>
        <p className="mt-4 text-muted max-w-xl mx-auto">{t("web.view.coming_soon_body")}</p>
        <div className="mt-8 inline-flex items-center gap-2 rounded-full bg-surface-2 px-4 py-2 text-sm font-medium text-muted">
          <Clock3 className="w-4 h-4" />
          {t("web.view.coming_soon")}
          <Sparkles className="w-4 h-4 text-accent" />
        </div>
      </section>
    </div>
  );
}
