/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The motion every app screen in this shell shares.
 *
 * CSS does the moving (app/app-screens.css: springs sampled from the native
 * clients' parameters, keyframes, the stacked-sheet geometry); these are the
 * handles a screen holds it by. Under prefers-reduced-motion the library
 * already cuts animation to nothing and the CSS drops the resting offsets, so
 * nothing here has to ask.
 *
 *   appear(i)          staggered fade-and-rise for the i-th item of a list
 *   PageTransition     a route arriving — for an app's template.tsx
 *   useTabDirection    which side a tab's panel slides in from
 *   StackedSheet       a sheet that pushes the one beneath it back
 *   useSheetHost       the page receding under the first sheet
 *   motion-press       (a class) press-scale for tappable cards and tiles
 */
export { appear } from "./appear";
export { PageTransition } from "./page-transition";
export { useTabDirection, type TabDirection } from "./use-tab-direction";
export { StackedSheet, useSheetHost } from "./stacked-sheet";
