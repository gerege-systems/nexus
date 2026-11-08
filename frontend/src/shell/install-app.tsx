"use client";

import { useEffect, useState } from "react";
import { MonitorDown, X } from "lucide-react";

import { useI18n } from "@/shared/i18n";
import { useInstall } from "@/shared/pwa";

const KEY = "nexus.install-offer.closed";

/**
 * «Апп болгож суулгах», floating in the corner rather than a row in any menu
 * (src/shared/pwa): the browser's own install dialog where there is one, the
 * Share → «Add to Home Screen» steps on an iPhone or iPad, and nothing once it
 * is installed, where neither exists, or after the person closed it.
 */
export function InstallOffer() {
  const { t } = useI18n();
  const { state, install } = useInstall();
  const [closed, setClosed] = useState(true);
  useEffect(() => {
    try {
      setClosed(localStorage.getItem(KEY) === "1");
    } catch {
      setClosed(false);
    }
  }, []);
  if (closed || (state !== "ready" && state !== "ios")) return null;
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
  };
  return (
    <div
      role="dialog"
      aria-label={t("web.action.install_app")}
      className="fixed right-4 bottom-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-2xl border border-line bg-surface p-3 pl-4 shadow-lg sm:w-[340px]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-background-muted text-muted [&_svg]:size-5">
        <MonitorDown aria-hidden />
      </span>
      {state === "ios" ? (
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-sm">{t("web.action.install_app")}</b>
          <small className="text-[13px] text-subtle">{t("web.pwa.ios_steps")}</small>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => void install().then(close)}
          className="h-11 min-w-0 flex-1 truncate rounded-xl bg-accent px-3 text-sm font-bold text-on-accent"
        >
          {t("web.action.install_app")}
        </button>
      )}
      <button
        type="button"
        onClick={close}
        aria-label={t("web.action.close")}
        className="grid size-11 shrink-0 place-items-center rounded-xl text-subtle hover:bg-surface-hover [&_svg]:size-4"
      >
        <X aria-hidden />
      </button>
    </div>
  );
}
