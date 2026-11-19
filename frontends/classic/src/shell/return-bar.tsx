"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, X } from "lucide-react";
import { forgetReturn, rememberReturn } from "@/shared/return-to";
import { useI18n } from "@/shared/i18n";

// Arrived from another platform's external-app link: a button nobody can miss
// that leads back there. It names the host it goes to, because the address it
// came from is the one part of this a crafted link could choose. It floats at
// the toast layer rather than sitting in the flow: the public landing's header
// is fixed over the top of the page and drew over a bar there, washing it out.
// Above the mobile tab bar below lg.
//
// In a file of its own because a public page draws it too, and a public page
// does not download the shell (app/providers.tsx).
export function ReturnBar() {
  const { t } = useI18n();
  const [back, setBack] = useState<string>();
  useEffect(() => {
    setBack(rememberReturn(window.location, safeSession()));
  }, []);
  if (!back) return null;
  const host = new URL(back).host;
  return (
    <div
      role="navigation"
      aria-label={t("web.action.return_to", { host })}
      className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-toast mx-auto flex max-w-md items-center gap-1 rounded-xl bg-accent p-1.5 text-on-accent shadow-2xl ring-1 ring-black/10 lg:bottom-6"
    >
      <a
        href={back}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-base font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-current"
      >
        <ArrowLeft className="size-6 shrink-0" aria-hidden />
        <span className="truncate">{t("web.action.return_to", { host })}</span>
      </a>
      <button
        type="button"
        onClick={() => {
          forgetReturn(safeSession());
          setBack(undefined);
        }}
        aria-label={t("base.action.close")}
        className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-current"
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}
function safeSession() {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}
