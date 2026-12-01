import React from "react";

import { Card } from "@/components/ui/card";

/**
 * One setting, key or entry, drawn as the organisation's connector cards are
 * (features/integrations/connections): an icon and its name with the state at the top
 * right, what it does beneath, the small facts, and its verbs along the bottom.
 */
export default function ItemCard({
  icon,
  title,
  description,
  status,
  meta,
  actions,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  description: string;
  /** The state, as a badge in the top right corner. */
  status?: React.ReactNode;
  meta: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <Card padding="none" className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className="shrink-0 rounded-lg bg-accent-soft p-2.5 text-accent [&_svg]:size-5">{icon}</div>
          <h3 className="min-w-0 text-sm font-semibold leading-snug text-foreground">{title}</h3>
        </div>
        {status ? <div className="shrink-0">{status}</div> : null}
      </div>
      {/* Three lines here; the whole text opens with the dialog. */}
      <p className="text-xs text-muted line-clamp-3" title={description}>
        {description}
      </p>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-subtle">{meta}</div>
      <div className="mt-auto flex items-center gap-2 [&>button:first-child]:flex-1">{actions}</div>
    </Card>
  );
}
