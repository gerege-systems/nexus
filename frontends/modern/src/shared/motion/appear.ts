/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { CSSProperties } from "react";

/**
 * Props for the `index`-th item of a list that fades and rises in, one after
 * another, the first time it is drawn:
 *
 *     {items.map((item, i) => <Card key={item.id} {...appear(i)} />)}
 *
 * The delay is a step per item and stops growing after the tenth
 * (app/app-screens.css), so a long list arrives as quickly as a short one.
 * Pass `className` through `cn()` when the element has classes of its own.
 */
export function appear(index: number): { className: string; style: CSSProperties } {
  return { className: "motion-appear", style: { "--motion-index": index } as CSSProperties };
}
