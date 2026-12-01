"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { resetAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { forgetTenants } from "@/shell/tenant-choices";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";

/** The address without `?ws=`: where the link leads once the question is settled. */
function withoutWorkspace(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete("ws");
  return url.pathname + url.search + url.hash;
}

/**
 * A link may name the workspace it belongs to (`?ws=<organisation id>`): an
 * app's request in a person's «Ирсэн» points at an organisation's screen, and
 * the person is standing in their home.
 *
 * The address alone never switches. Anybody can write a link, on any site, and
 * a switch nobody saw would leave the person acting in an organisation they
 * did not choose — the server checks that they are a member, not that they
 * meant to go. So the link only asks: a dialog names the organisation, and
 * the session moves when the person says so. An organisation that is not one
 * of the person's own is not offered at all, and `?ws=` leaves the address
 * either way.
 */
export function WorkspaceFromLink() {
  const { t } = useI18n();
  const ws = useSearchParams().get("ws");
  const [asked, setAsked] = useState<{ id: string; name: string; from: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    if (!ws) return;
    let alive = true;
    void (async () => {
      try {
        const me = await api.getMe();
        if (me.tenant_id !== ws) {
          const named = ((await api.getTenants()).tenants || []).find((option) => option.id === ws);
          if (named) {
            if (alive) setAsked({ id: named.id, name: named.name, from: me.tenant_name });
            return;
          }
        }
      } catch {
        // Not signed in, or the list could not be read: there is nobody to ask.
      }
      if (alive) window.history.replaceState(null, "", withoutWorkspace());
    })();
    return () => {
      alive = false;
    };
  }, [ws]);

  const stay = () => {
    setAsked(null);
    setFailure("");
    window.history.replaceState(null, "", withoutWorkspace());
  };

  const go = async (id: string) => {
    setBusy(true);
    setFailure("");
    try {
      await api.switchTenant(id);
      // Everything on screen was fetched for the workspace being left.
      resetAccess();
      forgetTenants();
      window.location.replace(withoutWorkspace());
    } catch (error) {
      setBusy(false);
      setFailure(describeError(error, t, t("web.message.tenant_switch_failed")));
    }
  };

  if (!asked) return null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) stay();
      }}
    >
      <DialogContent {...keepTypedInput()} className="max-w-[460px]">
        <DialogHeader>
          <DialogTitle>{t("web.view.ws_link_title")}</DialogTitle>
          <DialogDescription>{t("web.message.ws_link_body", { name: asked.name, from: asked.from })}</DialogDescription>
        </DialogHeader>
        {failure && (
          <p role="alert" className="m-0 text-sm text-danger">
            {failure}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={stay}>
            {t("web.action.ws_link_stay")}
          </Button>
          <Button type="button" loading={busy} onClick={() => void go(asked.id)}>
            {t("web.action.ws_link_switch", { name: asked.name })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
