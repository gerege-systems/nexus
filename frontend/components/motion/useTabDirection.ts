"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useRef } from "react";

export type TabDirection = "forward" | "back" | "none";

/**
 * Which way the content should move when the selected tab changes: from the
 * right when the new tab sits after the old one, from the left when before.
 * Put it on the panel as `data-direction` beside the `motion-tab` class.
 *
 * Read during render rather than kept in state: the panel that mounts for the
 * new tab must already carry the direction on its first frame, or it animates
 * from the wrong side and then corrects itself.
 */
export function useTabDirection(order: readonly string[], value: string): TabDirection {
  const previous = useRef(value);
  const direction = useRef<TabDirection>("none");
  if (previous.current !== value) {
    const from = order.indexOf(previous.current);
    const to = order.indexOf(value);
    direction.current = from < 0 || to < 0 || from === to ? "none" : to > from ? "forward" : "back";
    previous.current = value;
  }
  return direction.current;
}
