/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * A phone's sections along the bottom (the board's, the workspace's and the console's frames): a
 * frosted pill floating over the foot of the screen, the current section a raised soft bubble —
 * Contract MN's tab bar, in this deployment's own colours. The page under it needs
 * `pb-[calc(7rem+env(safe-area-inset-bottom))]` so its last row can scroll clear of it.
 */
export const tabPill =
  "fixed inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom))] z-30 flex gap-1 rounded-full border border-surface/75 bg-surface/70 p-[7px] " +
  "shadow-[0_0_0_1px_rgb(18_20_23/0.1),inset_0_1px_1px_rgb(255_255_255/0.95),0_14px_34px_-14px_rgb(18_20_23/0.38),0_2px_6px_rgb(18_20_23/0.06)] " +
  "backdrop-blur-xl backdrop-saturate-[1.8] dark:border-line dark:shadow-[0_0_0_1px_rgb(0_0_0/0.4),0_14px_34px_-14px_rgb(0_0_0/0.7)]";
export const tabPillItem =
  "relative flex h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full px-1 text-[12px] font-bold tracking-[-0.01em] " +
  "outline-none transition-[background-color,box-shadow,transform] duration-300 active:scale-[.94] focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-6";
export const tabPillRaised =
  "shadow-[inset_0_1px_0_rgb(255_255_255/0.9),inset_0_-1px_2px_rgb(18_20_23/0.06),0_1px_3px_rgb(18_20_23/0.06)] dark:shadow-none";
export const tabPillOff = "text-foreground hover:bg-foreground/5";
