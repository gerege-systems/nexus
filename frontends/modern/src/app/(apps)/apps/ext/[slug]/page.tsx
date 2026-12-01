"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * A mini app: an external app (manifest embed "iframe") drawn inside the shell.
 * The menu points here instead of opening a tab (internal/workspace/menu). The
 * server decides whether this person may open it and signs the launch token;
 * this screen asks for consent when the server says so, frames the app and
 * answers its bridge calls. docs/MINI_APPS.md.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { colorScheme } from "@/shared/color-scheme";
import { useI18n } from "@/shared/i18n";
import { launchMiniApp, type MiniAppConsent, type MiniAppLaunch } from "@/shared/miniapp-launch";
import { eventMessage, frameURL, parseRequest, reply, safeExternalLink } from "@/shared/miniapp-protocol";
import { hasCapability, invokeShell } from "@/shell/shell";

type State =
  | { kind: "loading" }
  | { kind: "consent"; consent: MiniAppConsent }
  | { kind: "open"; launch: MiniAppLaunch; src: string }
  | { kind: "error"; notFound: boolean };

export default function MiniAppPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [title, setTitle] = useState("");
  const [ready, setReady] = useState(false);

  const open = useCallback(
    async (approve: boolean) => {
      setState({ kind: "loading" });
      const result = await launchMiniApp(slug, approve).catch(() => null);
      if (!result || result.kind === "error") {
        setState({ kind: "error", notFound: result?.status === 404 });
      } else if (result.kind === "consent") {
        setState({ kind: "consent", consent: result.consent });
      } else {
        setTitle(result.launch.name);
        setState({ kind: "open", launch: result.launch, src: frameURL(result.launch.launch_url, location.origin, result.launch.token) });
      }
    },
    [slug],
  );

  useEffect(() => {
    void open(false);
  }, [open]);

  // The bridge. Only the window we framed, only on the origin we framed.
  const launch = state.kind === "open" ? state.launch : null;
  useEffect(() => {
    if (!launch) return;
    const target = () => frame.current?.contentWindow ?? null;
    const send = (message: unknown) => target()?.postMessage(message, launch.origin);

    async function answer(method: string, params: Record<string, unknown>): Promise<unknown> {
      switch (method) {
        case "ready":
          setReady(true);
          return null;
        case "close":
          router.back();
          return null;
        case "setTitle":
          if (typeof params.title !== "string") throw new Error("title must be a string");
          setTitle(params.title.slice(0, 80));
          return null;
        case "theme":
          return { scheme: colorScheme() };
        case "openLink": {
          const url = safeExternalLink(params.url);
          if (!url) throw new Error("only http, https, mailto and tel links open");
          if (hasCapability("external.open") && (await invokeShell("external.open", { url })).ok) return null;
          window.open(url, "_blank", "noopener,noreferrer");
          return null;
        }
        case "getLaunchToken": {
          const again = await launchMiniApp(slug);
          if (again.kind !== "ok" || !again.launch.token) throw new Error("no launch token");
          return { token: again.launch.token };
        }
      }
      throw new Error("unsupported method");
    }

    function onMessage(event: MessageEvent) {
      const request = parseRequest(event, target(), launch!.origin);
      if (!request) return;
      answer(request.method, request.params).then(
        (value) => send(reply(request.id, true, value)),
        (error: unknown) => send(reply(request.id, false, error instanceof Error ? error.message : String(error))),
      );
    }

    // The app learns the scheme on request and again whenever it changes.
    const observer = new MutationObserver(() => send(eventMessage("theme-changed", { scheme: colorScheme() })));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      observer.disconnect();
    };
  }, [launch, router, slug]);

  if (state.kind === "loading") {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center gap-3 text-sm text-muted" role="status">
        <Spinner decorative />
        {t("web.miniapp.opening")}
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="mx-auto max-w-xl p-6">
        <Alert variant="danger" live>
          {t(state.notFound ? "web.miniapp.not_found" : "web.miniapp.error")}
        </Alert>
      </div>
    );
  }

  if (state.kind === "consent") {
    const { consent } = state;
    return (
      <div className="mx-auto max-w-xl p-6">
        <Card className="space-y-4">
          <h1 className="text-xl font-semibold text-foreground">{t("web.miniapp.consent_title", { app: consent.client_name })}</h1>
          <p className="text-sm text-muted">{t("web.miniapp.consent_body")}</p>
          <ul className="list-disc space-y-1 ps-5 text-sm text-foreground">
            {consent.scopes.map((scope) => (
              <li key={scope}>{scopeLabel(t, scope)}</li>
            ))}
          </ul>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => router.back()}>
              {t("web.miniapp.action.decline")}
            </Button>
            <Button onClick={() => void open(true)}>{t("web.miniapp.action.allow")}</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-8rem)] min-h-96 flex-col">
      <div className="relative flex-1 overflow-hidden rounded-lg border border-line bg-surface">
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center gap-3 text-sm text-muted" role="status">
            <Spinner decorative />
            {t("web.miniapp.opening")}
          </div>
        )}
        <iframe
          ref={frame}
          src={state.src}
          title={title}
          className="relative h-full w-full border-0"
          // Its own origin, scripts and forms; no top navigation, no
          // device permissions. Popups open in the system browser unsandboxed
          // so a payment or sign-in page the app opens is a normal page.
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
          allow=""
          referrerPolicy="no-referrer"
          onLoad={() => setTimeout(() => setReady(true), 3000)}
        />
      </div>
    </div>
  );
}

const KNOWN_SCOPES = ["openid", "profile", "email", "phone", "roles", "offline_access"] as const;

function scopeLabel(t: ReturnType<typeof useI18n>["t"], scope: string): string {
  return (KNOWN_SCOPES as readonly string[]).includes(scope) ? t(`web.miniapp.scope.${scope as (typeof KNOWN_SCOPES)[number]}`) : scope;
}
