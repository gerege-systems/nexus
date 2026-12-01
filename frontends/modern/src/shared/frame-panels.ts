// The modern frame's panels (docs/FRONTEND_MODERN.md): on the page's ground, white with 24px corners and 20px between.
// The organisation's shell (shell/layout) and the console (portals/admin/console) draw their work area and right
// column with these, and their places bar as one pill.

/** The work area: a panel from lg, the screen's own padding below. */
export const workPanel =
  "@container relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 outline-none sm:p-6 lg:mb-5 lg:rounded-[var(--r-panel)] lg:border lg:border-line lg:bg-surface";

/** The right column: what a screen picked, from lg. */
export const sidePanel =
  "mx-5 mb-5 hidden w-[340px] shrink-0 overflow-y-auto rounded-[var(--r-panel)] border border-line bg-surface lg:block";

/** The places: one pill on the ground, the open one filled in the brand's colour. */
export const placesBar = "ms-2 hidden items-center gap-1 rounded-[16px] border border-line bg-surface p-1 shadow-xs lg:flex";
export const place = (on: boolean) =>
  "flex h-10 items-center rounded-[12px] px-3.5 text-[length:var(--t-14)] font-bold whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 " +
  (on ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted");
