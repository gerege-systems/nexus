/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * Whether a notification asks something of the person — to join, to accept an
 * invitation, to sign — rather than only telling them: the bell's «Хүсэлт»
 * filter and the Inbox's «Хүсэлт» tab read it the same way. The rule is the
 * kind: "ask" or "ask.…" (backend nexus.KindAsk, docs/REQUESTS.md). The words
 * after it are how apps written before the rule are still read; a decision
 * told back to the person ("join.decided") only tells.
 */
export const asksSomething = (n: { app: string; kind: string }) =>
  n.kind === "ask" ||
  n.kind.startsWith("ask.") ||
  (!n.kind.endsWith(".decided") && /join|member|invit|request|sign|esign/i.test(`${n.app} ${n.kind}`));

/**
 * Whether a notification's link may be followed: a path on this site, never
 * anywhere else. The server refuses anything else (nexus.Notification.Link);
 * this is the same rule on the way out, in one place for every screen that
 * opens one.
 */
export const isSitePath = (link: string) => link.startsWith("/") && !link.startsWith("//") && !link.includes("\\");
