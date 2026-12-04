"use client";

import "./line.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { WifiOff } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { endServerSession } from "@/shell/sign-out";
import { PERSONAL } from "@/shell/workspace-kind.mjs";
import { forgetAdopted } from "@/shared/adopted-mark";

/** Pieces the line screens share. */

/**
 * Ends the session (one retry; a 401 means it already had) and says whether it did. On false
 * the line must not hand the screen to the next person, who would find this one still signed in.
 */
export async function endSession(): Promise<boolean> {
  // A device many people use: the signature image one visitor adopted ends with their visit.
  forgetAdopted();
  return (await endServerSession()) !== null;
}

/**
 * The end of a visit on a shared screen. `end` signs out and then, while `counting`, counts
 * `seconds` down to `next`; `leave` signs out and goes to `next` at once. Neither hands the
 * screen on while the session may still be alive: `leaving` turns "failed" and the line shows
 * SignOutBlocked until `leave` succeeds.
 */
export function useVisitEnd(seconds: number, counting: boolean, next: () => void) {
  const [leaving, setLeaving] = useState<"idle" | "pending" | "failed">("idle");
  const [left, setLeft] = useState(seconds);
  const end = useCallback(async () => {
    setLeft(seconds);
    setLeaving("pending");
    setLeaving((await endSession()) ? "idle" : "failed");
  }, [seconds]);
  const leave = useCallback(async () => {
    setLeaving("pending");
    if (await endSession()) {
      setLeaving("idle");
      next();
    } else setLeaving("failed");
  }, [next]);
  useEffect(() => {
    if (!counting || leaving !== "idle") return;
    const id = setInterval(
      () =>
        setLeft((n) => {
          if (n <= 1) {
            clearInterval(id);
            next();
            return 0;
          }
          return n - 1;
        }),
      1000,
    );
    return () => clearInterval(id);
  }, [counting, leaving, next]);
  return { leaving, left, end, leave };
}

/** The screen a shared device shows while the last visitor could not be signed out: nobody else uses it until they are. */
export function SignOutBlocked(props: { className: string; style: React.CSSProperties; bar: React.ReactNode; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className={props.className} style={props.style}>
      <div className="kx-inner">
        {props.bar}
        <main className="kx-ct kx-ps" role="alert">
          <span className="kx-pico">
            <WifiOff />
          </span>
          <h1 className="kx-h">{t("line.kx.signout_failed_title")}</h1>
          <p className="kx-sub">{t("line.kx.signout_failed_body")}</p>
          <button type="button" className="kx-btn p" onClick={props.onRetry}>
            {t("line.kx.signout_retry")}
          </button>
        </main>
      </div>
    </div>
  );
}

/** The organisations a staff member may run the kiosk for: every workspace but the current one and homes. */
export function staffOrgs<T extends { id: string; kind?: string }>(list: T[] | undefined, current?: string): T[] {
  return (list ?? []).filter((one) => one.id !== current && one.kind !== PERSONAL);
}

/**
 * Seconds left before an idle timeout. Every touch, key or scroll restarts it.
 * `onExpire` runs once per countdown.
 */
export function useIdle(seconds: number, active: boolean, onExpire: () => void) {
  const [left, setLeft] = useState(seconds);
  // Set by reset(), which the effect below calls before its first tick reads it.
  const last = useRef(0);
  const fired = useRef(false);
  // The latest handler, for the tick that calls it.
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });

  const reset = useCallback(() => {
    last.current = Date.now();
    fired.current = false;
    setLeft(seconds);
  }, [seconds]);

  useEffect(() => {
    if (!active) return;
    reset();
    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart", "wheel"];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    const timer = setInterval(() => {
      const remaining = seconds - Math.floor((Date.now() - last.current) / 1000);
      setLeft(Math.max(remaining, 0));
      if (remaining <= 0 && !fired.current) {
        fired.current = true;
        expire.current();
      }
    }, 1000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [active, seconds, reset]);

  return { left, reset };
}
