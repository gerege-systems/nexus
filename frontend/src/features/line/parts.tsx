"use client";

import "./line.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/shell/api";
import { forgetAdopted } from "@/shared/adopted-mark";

/** Pieces the line screens share. */

/** Ends the session; the line decides what to show after. Best effort — the screen moves on either way. */
// The rail's preview of a line (EdgeViews) runs in the viewer's own session:
// a kiosk ending its visit there must not sign them out.
let previewing = false;
export function setPreview(on: boolean) {
  previewing = on;
}

export async function endSession() {
  if (previewing) return;
  await api.logout().catch(() => undefined);
  // A device many people use: the signature image one visitor adopted ends with their visit.
  forgetAdopted();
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
