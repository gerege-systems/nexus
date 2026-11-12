"use client";

/**
 * Where an operator's handover becomes a session.
 *
 * The console cannot set a cookie on this hostname, so it hands the operator a
 * link here instead. The page does one thing — spend the token — and then
 * sends them to the organisation's own screens, where the amber banner is
 * waiting.
 *
 * It runs immediately rather than asking for a confirmation. The decision was
 * already made, with a reason and a second factor, in the console; a second
 * "are you sure" here would only give the sixty-second handover a chance to
 * expire.
 */

import { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";

import { redeemImpersonation } from "@/features/auth/api";
import { takeHandoverToken } from "@/features/auth/handover-token";
import { ApiError } from "@/shared/api/request";
import { useI18n } from "@/shared/i18n";

export default function ImpersonatePage() {
  const { t } = useI18n();
  const [failure, setFailure] = useState("");
  // React runs effects twice in development, and this token is single-use: the
  // second run would spend a token the first one had already redeemed and show
  // the operator an error for a session that actually started. It also holds
  // when `t` is remade by a dictionary that loads late: the address is empty
  // by then, and a second read would call a live handover dead.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // The handover is single-use and sixty seconds old; the address bar and
    // the history entry do not need a copy. It is in the fragment, which no
    // server sees, and it is out of the address before the token is spent.
    const token = takeHandoverToken();

    void (async () => {
      if (!token) {
        setFailure(t("auth.message.link_dead"));
        return;
      }
      try {
        try {
          await redeemImpersonation(token);
        } catch (err) {
          const said = err instanceof ApiError ? err.body?.error : undefined;
          setFailure((typeof said === "string" && said) || t("auth.message.link_dead"));
          return;
        }
        // A full navigation rather than a client-side push: the shell reads
        // /me on mount, and it needs to do that with the new cookie.
        window.location.assign("/");
      } catch {
        setFailure(t("auth.message.link_dead"));
      }
    })();
  }, [t]);

  return (
    <div className="min-h-dvh grid place-items-center bg-surface-2 px-4">
      <div className="w-full max-w-sm bg-surface rounded-lg border border-line p-6 space-y-3 text-center">
        <ShieldCheck className="w-6 h-6 text-warning mx-auto" />
        {failure ? (
          <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
            {failure}
          </p>
        ) : (
          <p className="text-sm text-muted">{t("auth.message.impersonation_starting")}</p>
        )}
      </div>
    </div>
  );
}
