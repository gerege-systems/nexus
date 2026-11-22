"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The bell in this browser while no tab is open (Web Push, shared/web-push): on and off, beside «Мэдэгдэл»'s
// «mark all read». Not drawn where the browser cannot or the deployment has no key; a refusal in the
// browser says how to undo it. (Lost when the notifications screens became one, 2026-11; back 2026-11-22.)

import { useEffect, useState } from "react";
import { BellOff, BellRing } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { useSay } from "@/shared/landing-kit";
import { disableWebPush, enableWebPush, webPushState, type WebPushState } from "@/shared/web-push";

export function BrowserPush() {
  const say = useSay();
  const [state, setState] = useState<WebPushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    webPushState().then(setState, () => setState("unavailable"));
  }, []);
  if (state === null || state === "unsupported" || state === "unavailable") return null;
  const on = state === "on";
  const blocked = state === "blocked";
  const label = blocked
    ? say("Хөтөч мэдэгдэл хаасан — хөтчийн тохиргооноос зөвшөөрнө үү", "Notifications are blocked in this browser's settings")
    : on
      ? say("Хөтөч дээр мэдэгдэл: асаалттай (унтраах)", "Browser notifications: on (turn off)")
      : say("Хөтөч дээр мэдэгдэл авах", "Notify me in this browser");
  return (
    <button
      type="button"
      disabled={busy || blocked}
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={async () => {
        setBusy(true);
        try {
          setState(on ? await disableWebPush() : await enableWebPush());
        } catch {
          setState(await webPushState().catch(() => "unavailable" as const));
        } finally {
          setBusy(false);
        }
      }}
      className={cn(
        "grid size-11 flex-none place-items-center rounded-[10px] border border-line bg-surface hover:text-foreground disabled:opacity-50",
        on ? "text-accent" : "text-muted",
      )}
    >
      {on ? <BellRing className="size-[18px]" aria-hidden /> : <BellOff className="size-[18px]" aria-hidden />}
    </button>
  );
}
