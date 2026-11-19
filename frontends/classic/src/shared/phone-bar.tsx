"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { createContext, useContext, useEffect, useRef } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** A way back from a screen, and its title: what the phone frame's bar shows in place of the mark and the workspace. */
export type PhoneBar = { title: string; label: string; href?: string; onClick?: () => void };

// The frame (shell/phone-frame) provides where a screen puts its bar; outside a frame there is none.
const BarContext = createContext<((bar: { current: PhoneBar } | null) => void) | null>(null);
export const PhoneBarProvider = BarContext.Provider;

/**
 * A sub-screen's way back and title, in the frame's bar while it is mounted
 * (the back where the mark is, the title where the workspace is). Outside a
 * frame it is the link it stands for, at the top of the screen.
 */
export function PhoneBack(bar: PhoneBar) {
  const set = useContext(BarContext);
  // The latest handler, read when the bar is pressed; the bar itself is set again only when what it shows changes.
  const latest = useRef(bar);
  useEffect(() => {
    latest.current = bar;
  });
  useEffect(() => {
    if (!set) return;
    set({ current: latest.current });
    return () => set(null);
  }, [set, bar.title, bar.label, bar.href]);
  if (set) return null;
  return (
    <Link
      href={bar.href ?? ""}
      onClick={(event) => {
        if (!bar.onClick) return;
        event.preventDefault();
        bar.onClick();
      }}
      className="-my-2 -ms-2 flex h-10 items-center gap-0.5 self-start ps-1 pe-2.5 text-sm font-bold text-accent-subtle-foreground [&>svg]:size-5"
    >
      <ChevronLeft aria-hidden />
      {bar.label}
    </Link>
  );
}

/** Whether the screen is inside the phone frame, whose bar takes the title of a screen with a way back. */
export function useInPhoneFrame() {
  return useContext(BarContext) !== null;
}
