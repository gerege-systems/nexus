/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * Whether a notification asks something of the person — to join, to accept an
 * invitation, to sign — rather than only telling them: the bell's «Хүсэлт»
 * filter and the Inbox's «Хүсэлт» tab read it the same way.
 */
export const asksSomething = (n: { app: string; kind: string }) => /join|member|invit|request|sign|esign/i.test(`${n.app} ${n.kind}`);
