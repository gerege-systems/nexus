"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The sheet a dangerous action opens when the session is too old for it.
 *
 * The API refuses such an action 403 `fresh_sign_in_required`
 * (nexus.RequireFreshSignIn, backend/pkg/nexus/stepup.go): a cookie hours old
 * is what gets stolen, a sign-in a minute ago is the person. `request()`
 * (src/shared/api/client.ts) hands the refusal here; the person signs in again — a
 * passkey, or e-ID by QR — and the same request is sent once more, so the screen
 * that asked never sees the step.
 *
 * Signing in opens a new session, and a new session opens in the person's first
 * workspace. So before it the sheet notes who is signed in and where; after it
 * the person must be the same one (anybody else is not this request's author:
 * nothing is retried and the page reloads as them), and the session is moved
 * back to the workspace the action was meant for.
 *
 * Mounted once, in app/providers.tsx.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Fingerprint } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import EIDLogin, { type EIDFlow } from "@/features/auth/eid-login";
import { api } from "@/shell/api";
import { setFreshSignInHandler } from "@/shared/api/client";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { getPasskey, passkeyCancelled, passkeysSupported } from "@/features/auth/passkey";

type Who = { id: string; tenant_id: string };
type Asking = { who: Who; resolve: (signedIn: boolean) => void };

/** What happens after a sign-in in the sheet: retry (true) or not (false). */
export async function afterFreshSignIn(
  before: Who,
  deps: { getMe: () => Promise<Who>; switchTenant: (id: string) => Promise<unknown>; reload: () => void },
): Promise<boolean> {
  const now = await deps.getMe();
  if (now.id !== before.id) {
    // Somebody else's passkey or e-ID: their session now, not this request's.
    deps.reload();
    return false;
  }
  if (before.tenant_id && now.tenant_id !== before.tenant_id) await deps.switchTenant(before.tenant_id);
  return true;
}

export function FreshSignInSheet() {
  const { t } = useI18n();
  const [asking, setAsking] = useState<Asking | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<Asking | null>(null);
  // The console can switch passkey sign-in off (auth.passkey_login).
  const [passkeyOn, setPasskeyOn] = useState(true);

  const finish = useCallback((signedIn: boolean) => {
    const open = current.current;
    current.current = null;
    setAsking(null);
    setBusy(false);
    setError("");
    open?.resolve(signedIn);
  }, []);

  useEffect(() => {
    setFreshSignInHandler(async () => {
      // Who is asking, while the old session still answers. No answer means
      // no session at all: a sign-in screen's business, not this sheet's.
      let who: Who;
      try {
        const me = await api.getMe();
        who = { id: me.id, tenant_id: me.tenant_id };
      } catch {
        return false;
      }
      const sso = await api.ssoConfig().catch(() => null);
      setPasskeyOn(sso?.passkey_login !== false);
      return new Promise<boolean>((resolve) => {
        const next = { who, resolve };
        current.current = next;
        setAsking(next);
      });
    });
    return () => {
      setFreshSignInHandler(null);
      current.current?.resolve(false);
      current.current = null;
    };
  }, []);

  const signedIn = useCallback(async () => {
    const open = current.current;
    if (!open) return;
    setBusy(true);
    try {
      const retry = await afterFreshSignIn(open.who, {
        getMe: async () => {
          const me = await api.getMe();
          return { id: me.id, tenant_id: me.tenant_id };
        },
        switchTenant: api.switchTenant,
        reload: () => window.location.reload(),
      });
      finish(retry);
    } catch {
      setBusy(false);
      setError(t("auth.fresh.failed"));
    }
  }, [finish, t]);

  async function withPasskey() {
    setError("");
    setBusy(true);
    try {
      const begun = await api.passkeyLoginBegin();
      const credential = await getPasskey(begun.options);
      await api.passkeyLoginFinish(begun.ceremony, credential);
      await signedIn();
    } catch (err) {
      setBusy(false);
      if (!passkeyCancelled(err)) setError(t("auth.fresh.failed"));
    }
  }

  // QR only, started on mount and stopped on close (EIDLogin's `flow` mode):
  // the person is at a desk in the console, and the e-ID app on their phone
  // approves. No same-device return — this tab polls and finishes itself.
  const eidFlow: EIDFlow = {
    start: () => api.startEID(""),
    finish: (sessionID, signal) => api.pollEID(sessionID, signal),
    qr: (sessionID, signal) => api.refreshEIDQR(sessionID, false, signal),
  };

  return (
    <Dialog
      open={!!asking}
      onOpenChange={(open) => {
        if (!open) finish(false);
      }}
    >
      <DialogContent {...keepTypedInput()}>
        <DialogHeader>
          <DialogTitle>{t("auth.fresh.title")}</DialogTitle>
          <DialogDescription>{t("auth.fresh.lede")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {error && <Alert variant="danger">{error}</Alert>}
          {passkeyOn && passkeysSupported() && (
            <Button className="w-full" onClick={() => void withPasskey()} disabled={busy}>
              <Fingerprint className="size-4" aria-hidden /> {t("auth.fresh.passkey")}
            </Button>
          )}
          <p className="text-center text-xs text-muted">{t("auth.fresh.eid")}</p>
          {asking && <EIDLogin compact variant="signin" flow={eidFlow} onLinked={() => void signedIn()} />}
          <Button variant="ghost" className="w-full" onClick={() => finish(false)} disabled={busy}>
            {t("base.action.cancel")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
