import { useContext, type ReactNode } from "react";

import { ScreenName } from "@/shared/board-side";

/**
 * A screen's title row: its h1, one sentence under it, and the actions that
 * belong to the whole screen.
 *
 * The design system has no page header, so this is the one local piece of
 * screen chrome — it arranges library parts, it does not restyle them. A distribution restyles both
 * titles through their hooks: data-slot screen-title, screen-title-icon, screen-subtitle (docs/DISTRIBUTION.md).
 */
export function PageHeader({ icon, title, subtitle, actions }: { icon: ReactNode; title: string; subtitle: string; actions?: ReactNode }) {
  // Named as its row in the left menu, where it has one.
  title = useContext(ScreenName) ?? title;
  return (
    <header data-slot="screen-title" className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-foreground">
          <span data-slot="screen-title-icon" className="contents">
            {icon}
          </span>
          {title}
        </h1>
        <p data-slot="screen-subtitle" className="mt-1 text-sm text-muted">
          {subtitle}
        </p>
      </div>
      {/* On a phone the screen's actions take the row under the title, full width and 48px. */}
      {actions ? (
        <div className="flex flex-wrap gap-2 max-md:w-full max-md:[&_a]:h-12 max-md:[&_a]:flex-1 max-md:[&_a]:justify-center max-md:[&_a]:rounded-2xl max-md:[&_button]:h-12 max-md:[&_button]:flex-1 max-md:[&_button]:justify-center max-md:[&_button]:rounded-2xl max-md:[&_button]:text-sm">
          {actions}
        </div>
      ) : null}
    </header>
  );
}

/**
 * A settings screen's title, as «Эрхийн тохиргоо» draws its own: the icon in its tile and the h1, one
 * sentence under them. Where it belongs is the breadcrumb's (the menu's group), not a line over it.
 */
export function ScreenTitle({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle: string }) {
  title = useContext(ScreenName) ?? title;
  return (
    <header data-slot="screen-title" className="flex flex-col gap-2">
      <h1 className="flex items-center gap-3 text-[28px] leading-[1.1] text-foreground">
        <span
          aria-hidden
          data-slot="screen-title-icon"
          className="grid size-10 place-items-center rounded-[12px] bg-accent-soft text-accent [&>svg]:size-5"
        >
          {icon}
        </span>
        {title}
      </h1>
      <p data-slot="screen-subtitle" className="text-sm text-subtle">
        {subtitle}
      </p>
    </header>
  );
}
