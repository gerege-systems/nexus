"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";

/**
 * The board's third column (portals/me/board/board-shell.tsx): on a computer, a screen's picked item stands
 * at the frame's right edge, full height, as contract.mn's settings draw it. A screen portals its panel here;
 * the column shows only while something is in it. Elsewhere (a phone, a tablet, an organisation's shell) the
 * screen keeps its panel itself.
 */
export const BOARD_SIDE = "board-side";

const LG = "(min-width: 1024px)";

/** A computer's width (lg), where the board draws its third column. */
export function useWide(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(LG);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(LG).matches,
    () => false,
  );
}

/** The column to portal into: there and on a computer, or null. */
export function useBoardSide(): HTMLElement | null {
  const wide = useWide();
  const [node, setNode] = useState<HTMLElement | null>(null);
  useEffect(() => setNode(document.getElementById(BOARD_SIDE)), []);
  return wide ? node : null;
}

/** A panel's head in the board's right column, as a screen's: its name and the line under it, the screens' margins. */
export function SideHead({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-line px-6 pt-3 pb-4">
      <b className={menuTitle}>{title}</b>
      {sub ? <small className={menuSub}>{sub}</small> : null}
    </div>
  );
}

/**
 * A screen's own right panel (what it is about, or what is picked in it): drawn in the board's column on a
 * computer, nothing elsewhere — the screen already shows it there. Only one screen draws one at a time.
 */
export function BoardSide({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children: ReactNode }) {
  const slot = useBoardSide();
  if (!slot) return null;
  return createPortal(
    <>
      <SideHead title={title} sub={sub} />
      <div className="flex flex-col gap-4 px-6 py-5">{children}</div>
    </>,
    slot,
  );
}

/**
 * What a screen opens from one of its rows: in the board's right column on a computer, the row's editor beside
 * the list (as «Миний мэдээлэл»'s); a dialog elsewhere.
 */
export function SideOrDialog({
  title,
  sub,
  onClose,
  bare,
  children,
}: {
  title: string;
  sub?: ReactNode;
  onClose: () => void;
  /** Its own buttons close it: no «Хаах» under it. */
  bare?: boolean;
  children: ReactNode;
}) {
  const slot = useBoardSide();
  if (slot) {
    return createPortal(
      <>
        <SideHead title={title} sub={sub} />
        <div className="flex flex-col gap-4 px-6 py-5">
          {children}
          {bare ? null : (
            <Button variant="ghost" className="self-start" onClick={onClose}>
              {"←"} <CloseLabel />
            </Button>
          )}
        </div>
      </>,
      slot,
    );
  }
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent {...keepTypedInput()} className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function CloseLabel() {
  const { t } = useI18n();
  return <>{t("base.action.close")}</>;
}

/** A panel's facts, each its name and value (a value to fix in the warning's colour). */
export function SideFacts({ rows }: { rows: [ReactNode, ReactNode, boolean?][] }) {
  return (
    <dl className="m-0 flex flex-col divide-y divide-line text-sm">
      {rows.map(([label, value, warn], i) => (
        <div key={i} className="flex items-center justify-between gap-3 py-2.5">
          <dt className="min-w-0 truncate text-subtle">{label}</dt>
          <dd className={warn ? "m-0 font-semibold text-warning" : "m-0 font-semibold text-foreground"}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A panel's note: what the screen is for, how it works. */
export function SideNote({ children }: { children: ReactNode }) {
  return <p className="m-0 rounded-xl border border-line px-3 py-2.5 text-xs leading-relaxed text-subtle">{children}</p>;
}

/** A menu's or a panel's own name over it, as a screen's title (type-sizes.css h1): the chosen title size, heavy, in the accent. */
// Line height and tracking as the work area's h1 (app/type-sizes.css), so the three columns' titles stand on one line.
/** The line under it, as a screen's subtitle (shell/page-header): the description's size, 8px under the title. */
export const menuSub = "text-[length:var(--fs-desc)] leading-[var(--lh-desc)] text-subtle";
/** A title's row with something beside it: the title's line height, whatever stands at its end. */
export const titleRow = "h-[calc(var(--fs-title)*1.25)]";
export const menuTitle = "text-[length:var(--fs-title)] leading-[1.25] font-extrabold tracking-[-0.025em] text-accent";

/** A column's head as a screen's: its name, and under it a description's line, the same margins as the screen beside it. */
/** `bare`: no place for a screen's action (MenuAction) — a head that is not the frame's left menu's. */
export function MenuHead({ title, sub, bare }: { title: string; sub?: string; bare?: boolean }) {
  return (
    <div data-menu-head className="flex flex-col gap-2 px-3 pb-4">
      {/* As tall as the title's line: an action at its end (40px) overhangs it evenly rather than pushing it down. */}
      <span className={cn("flex items-center justify-between gap-2", titleRow)}>
        <span className={menuTitle}>{title}</span>
        {/* A screen's one action for its whole section (MenuAction), at the end of its name. */}
        {bare ? null : <span id={MENU_ACTION} className="contents" />}
      </span>
      {sub ? <span className={menuSub}>{sub}</span> : null}
    </div>
  );
}

/**
 * The screen's name as the left menu calls it (shell/layout provides it on the menu row's own path): a screen's title
 * (shell/page-header) takes it, so the work area and its menu row say the same.
 */
export const ScreenName = createContext<string | undefined>(undefined);

/** A screen's own title in words, or its left-menu row's name where it has one (ScreenName). */
export function Named({ children }: { children: ReactNode }) {
  return <>{useContext(ScreenName) ?? children}</>;
}

/** The right column of a screen that has nothing in it to help with: its name, and that there is nothing. */
export function SideEmpty({ title }: { title: string }) {
  const { t } = useI18n();
  return (
    <>
      <SideHead title={title} sub={t("board.side.empty")} />
    </>
  );
}

export const MENU_ACTION = "menu-head-action";

const OPEN_KEY = "gerege_sidebar_open";

/**
 * A left menu open or folded to its icons, as the organisation's panel is (shell/layout, the same key): one choice for
 * every menu. `on`: this menu is drawn (the frame's head, portals/me/board/frame, folds its workspace name with it —
 * told on <html>, gone with the menu).
 */
export function useMenuFold(on = true): [open: boolean, toggle: () => void] {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    try {
      setOpen(localStorage.getItem(OPEN_KEY) !== "false");
    } catch {}
  }, []);
  useEffect(() => {
    if (!on) return;
    document.documentElement.toggleAttribute("data-menu-folded", !open);
    return () => document.documentElement.removeAttribute("data-menu-folded");
  }, [on, open]);
  const toggle = () =>
    setOpen((v) => {
      try {
        localStorage.setItem(OPEN_KEY, String(!v));
      } catch {}
      return !v;
    });
  return [open, toggle];
}

/**
 * A left menu's foot as the frame draws it (the person's board: the fold, the platform's name — portals/me/board/side-menu
 * MenuFoot), for a screen's own left menu (shared/messages-shell); none where the frame gives none.
 */
export const MenuFootSlot = createContext<((open: boolean, toggle: () => void) => ReactNode) | null>(null);

/** The left menu's place for a screen's own filters, under its rows (shell/layout's panel). */
export const MENU_FILTERS = "menu-filters";

/**
 * The left menu's place for a screen's filters while it is on screen (MENU_FILTERS); null where there is none — a
 * phone, the person's board, the panel folded — and the screen keeps its filters itself.
 */
export function useMenuSlot(): HTMLElement | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const node = document.getElementById(MENU_FILTERS);
    if (!node?.parentElement || typeof ResizeObserver === "undefined") return;
    // The panel folding or hiding below lg resizes it to nothing: read again each time it resizes.
    const watch = new ResizeObserver(() => setSlot(node.checkVisibility() ? node : null));
    watch.observe(node.parentElement);
    return () => watch.disconnect();
  }, []);
  return slot;
}

/**
 * A screen's action that belongs to its section (adding a contact in «Харилцагчид»): at the end of the left
 * menu's head (MenuHead) when the menu shows one, else where the screen puts it.
 */
export function MenuAction({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(MENU_ACTION)), []);
  return slot ? createPortal(children, slot) : <>{children}</>;
}
