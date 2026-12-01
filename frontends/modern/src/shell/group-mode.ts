import { useCallback, useEffect, useState } from "react";

/**
 * How the panel's menu groups open and close — one choice per browser.
 *
 *   open      — the behaviour before this existed: every group open, each one
 *               shut by hand stays shut. A newly installed app's groups arrive open.
 *   closed    — every group shut except the one holding the current page; a
 *               group opened by hand stays open. New groups arrive shut.
 *   accordion — at most one group of the panel open: opening one shuts the rest,
 *               and moving to a page opens its group.
 *
 * The two lists are kept apart so each mode can default the groups nobody has
 * touched the way that mode means: `closed` holds the groups shut in open mode
 * (the list the shell stored before modes existed, under the same key), `opened`
 * the groups opened in the other two.
 */
export type GroupMode = "open" | "closed" | "accordion";
export const GROUP_MODES: readonly GroupMode[] = ["open", "closed", "accordion"];

export type GroupState = { mode: GroupMode; closed: string[]; opened: string[] };

export const INITIAL_GROUP_STATE: GroupState = { mode: "open", closed: [], opened: [] };

export function isGroupClosed(state: GroupState, id: string) {
  return state.mode === "open" ? state.closed.includes(id) : !state.opened.includes(id);
}

/** Choosing a mode (again) lays the panel's groups out the way the mode means. */
export function chooseGroupMode(state: GroupState, mode: GroupMode, visible: string[], active?: string): GroupState {
  if (mode === "open") return { ...state, mode, closed: state.closed.filter((id) => !visible.includes(id)) };
  const keep = active && visible.includes(active) ? [active] : [];
  return { ...state, mode, opened: [...state.opened.filter((id) => !visible.includes(id)), ...keep] };
}

export function toggleGroup(state: GroupState, id: string, visible: string[]): GroupState {
  if (state.mode === "open")
    return { ...state, closed: state.closed.includes(id) ? state.closed.filter((x) => x !== id) : [...state.closed, id] };
  if (state.opened.includes(id)) return { ...state, opened: state.opened.filter((x) => x !== id) };
  // Another panel's groups are not this panel's accordion: they keep their state.
  const rest = state.mode === "accordion" ? state.opened.filter((x) => !visible.includes(x)) : state.opened;
  return { ...state, opened: [...rest, id] };
}

/** The current page's group opens when the mode hides groups (never in open mode: a group shut there stays shut). */
export function revealGroup(state: GroupState, id: string, visible: string[]): GroupState {
  if (state.mode === "open") return state;
  if (state.mode === "accordion") {
    const others = state.opened.filter((x) => visible.includes(x) && x !== id);
    if (state.opened.includes(id) && others.length === 0) return state;
    return { ...state, opened: [...state.opened.filter((x) => !visible.includes(x)), id] };
  }
  return state.opened.includes(id) ? state : { ...state, opened: [...state.opened, id] };
}

/** The panel heading's expand-all / collapse-all, over the groups on screen only. */
export function setAllGroups(state: GroupState, visible: string[], open: boolean): GroupState {
  if (state.mode === "open")
    return {
      ...state,
      closed: open ? state.closed.filter((id) => !visible.includes(id)) : [...new Set([...state.closed, ...visible])],
    };
  // An accordion opens one group at a time, so it only folds.
  if (open && state.mode === "accordion") return state;
  return {
    ...state,
    opened: open ? [...new Set([...state.opened, ...visible])] : state.opened.filter((id) => !visible.includes(id)),
  };
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string"))] : [];
}

/** Hand-edited or half-written storage is not worth a crashed shell: anything unreadable is the default. */
export function readGroupState(storage: Pick<Storage, "getItem">, key: string): GroupState {
  const read = (k: string) => {
    try {
      return JSON.parse(storage.getItem(k) || "null");
    } catch {
      return null;
    }
  };
  const mode = read(`${key}_mode`);
  return {
    mode: GROUP_MODES.includes(mode) ? mode : "open",
    closed: strings(read(key)),
    opened: strings(read(`${key}_open`)),
  };
}

export function writeGroupState(storage: Pick<Storage, "setItem">, key: string, state: GroupState) {
  try {
    storage.setItem(key, JSON.stringify(state.closed));
    storage.setItem(`${key}_open`, JSON.stringify(state.opened));
    storage.setItem(`${key}_mode`, JSON.stringify(state.mode));
  } catch {
    /* storage full or blocked: the choice is just not remembered */
  }
}

function safeLocal() {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * The panel's group state for `visible` (the groups on screen) with `active`
 * the group of the current page. Read after mount — there is no storage on the
 * server, and the first paint is the open default either way.
 */
export function useGroupMode(key: string, visible: string[], active?: string) {
  const [state, setState] = useState<GroupState>(INITIAL_GROUP_STATE);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const storage = safeLocal();
    if (storage) setState(readGroupState(storage, key));
    setReady(true);
  }, [key]);

  const update = useCallback(
    (change: (prev: GroupState) => GroupState) =>
      setState((prev) => {
        const next = change(prev);
        if (next !== prev) {
          const storage = safeLocal();
          if (storage) writeGroupState(storage, key, next);
        }
        return next;
      }),
    [key],
  );

  // visible is a fresh array every render; its contents are what matter.
  const visibleKey = visible.join("\n");
  useEffect(() => {
    if (ready && active) update((prev) => revealGroup(prev, active, visibleKey.split("\n")));
  }, [ready, active, visibleKey, update]);

  const closedGroups = visible.filter((id) => isGroupClosed(state, id));
  // What the heading's button does next. Expand-all is not an accordion's to
  // offer, so there it only folds — and is absent with nothing to fold.
  const expandsAll = closedGroups.length > 0 && state.mode !== "accordion";
  const canToggleAll = state.mode !== "accordion" || closedGroups.length < visible.length;
  return {
    mode: state.mode,
    closedGroups,
    expandsAll,
    setMode: (mode: GroupMode) => update((prev) => chooseGroupMode(prev, mode, visible, active)),
    toggle: (id: string) => update((prev) => toggleGroup(prev, id, visible)),
    toggleAll: canToggleAll ? () => update((prev) => setAllGroups(prev, visible, expandsAll)) : undefined,
  };
}
