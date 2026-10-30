"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The embed line's front door. A host platform opens embed.<domain>/?host=<id>
 * with its signed launch in the fragment; this screen trades it for a session
 * (POST /auth/embed/exchange) and goes on into the platform. A host identity
 * not yet linked to an account is sent to the same eID binding a first Google
 * sign-in uses. docs/MINI_APPS.md.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@gerege-systems/ui";
import { CircleAlert, Lock, RefreshCw } from "lucide-react";
import EIDWidget from "@/features/auth/eid-widget";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { apiBase } from "@/shared/api/base";
import { resetAccess } from "@/shell/access";
import { freshPayload, loadGuest, notifyReady, readLaunch, saveGuest } from "@/shared/miniapp-guest";

type Failure = "no_launch" | "refused" | "error";

export default function EmbedPage() {
  const router = useRouter();
  const { t } = useI18n();
  const brand = useBrand();
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const launched = readLaunch(window.location);
      // Off the address bar: the payload is a credential.
      if (launched) history.replaceState(history.state, "", window.location.pathname);
      const context = launched ?? loadGuest();
      if (!context) {
        setFailure("no_launch");
        return;
      }
      saveGuest(context);
      notifyReady(context);
      const payload = launched?.payload || (await freshPayload(context).catch(() => ""));
      const res = await fetch(`${apiBase()}/auth/embed/exchange`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ host: context.host, payload }),
      }).catch(() => null);
      if (cancelled) return;
      if (!res) return setFailure("error");
      if (res.status === 401 || res.status === 404) return setFailure("refused");
      const body = (await res.json().catch(() => ({}))) as { status?: string; bind_url?: string };
      if (!res.ok) return setFailure("error");
      if (body.status === "bind" && body.bind_url?.startsWith("/")) {
        window.location.assign(body.bind_url);
        return;
      }
      resetAccess();
      router.replace("/account/dashboard");
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  // A phone app's front door: the brand, what is happening, and — when it did
  // not work — what to do about it.
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center px-6 pt-[12dvh] pb-8 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={brand.logoUrl}
        alt=""
        width={72}
        height={72}
        className="size-[72px] rounded-[22px] shadow-[0_12px_32px_-12px_rgb(15_26_74/35%)]"
      />
      <h1 className="mt-5 text-[26px] font-extrabold tracking-[-0.02em] text-foreground">{brand.name}</h1>
      <p className="mt-1 text-sm text-subtle">{t("web.embed.via_eid")}</p>

      <div
        className={failure === "no_launch" ? "mt-8 flex w-full flex-1 flex-col" : "mt-12 flex w-full flex-1 flex-col items-center"}
        role="status"
        aria-live="polite"
      >
        {failure === "no_launch" ? (
          // Opened outside a host's app (a browser, a link): no launch to trade,
          // so eID Mongolia signs the person in right here — the main site's
          // own button (public/eid-login.js): pressed, a dialog with the QR
          // code — landing on the mini app's home.
          <div className="mx-auto w-full max-w-[320px]">
            <EIDWidget next="/account/dashboard" />
          </div>
        ) : failure ? (
          <>
            <span
              aria-hidden
              className="tone-red grid size-12 place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-6"
            >
              <CircleAlert />
            </span>
            <b className="mt-4 text-lg text-foreground">{t(`web.embed.${failure}_title`)}</b>
            <p className="mt-1.5 max-w-[320px] text-sm leading-relaxed text-subtle">{t(`web.embed.${failure}`)}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-7 inline-flex h-12 w-full max-w-[320px] items-center justify-center gap-2 rounded-2xl bg-accent text-[15px] font-bold text-accent-foreground"
            >
              <RefreshCw className="size-4" aria-hidden /> {t("web.embed.retry")}
            </button>
          </>
        ) : (
          <>
            <Spinner size="lg" decorative />
            <p className="mt-4 text-[15px] font-semibold text-foreground">{t("web.embed.signing_in")}</p>
          </>
        )}
      </div>

      <p className="flex items-center gap-1.5 text-xs text-subtle">
        <Lock className="size-3.5" aria-hidden />
        {t("web.embed.secure")}
      </p>
    </main>
  );
}
