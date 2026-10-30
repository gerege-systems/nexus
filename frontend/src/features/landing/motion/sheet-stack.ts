/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The sheets open right now, in the order they opened.
 *
 * One list for the whole page rather than a React context: a sheet opened by a
 * sheet is usually a sibling in the tree, not a child (a confirmation beside
 * the form it confirms), and the page behind them needs the count without
 * being an ancestor of either. Each StackedSheet reads its own position from
 * this list — how many stand on top of it — and the host reads its length.
 */
type Listener = () => void;

const EMPTY: readonly string[] = [];
let stack: readonly string[] = EMPTY;
const listeners = new Set<Listener>();

function publish(next: readonly string[]) {
  stack = next;
  for (const listener of listeners) listener();
}

export const sheetStack = {
  push(id: string) {
    if (!stack.includes(id)) publish([...stack, id]);
  },
  remove(id: string) {
    if (stack.includes(id)) publish(stack.filter((open) => open !== id));
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  snapshot: () => stack,
  serverSnapshot: () => EMPTY,
};
