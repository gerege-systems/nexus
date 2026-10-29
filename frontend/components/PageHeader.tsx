import type { ReactNode } from "react";

/**
 * A screen's title row: its h1, one sentence under it, and the actions that
 * belong to the whole screen.
 *
 * The design system has no page header, so this is the one local piece of
 * screen chrome — it arranges library parts, it does not restyle them.
 */
export function PageHeader({
  icon,
  title,
  subtitle,
  actions,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-foreground">
          {icon}
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {actions}
    </header>
  );
}
