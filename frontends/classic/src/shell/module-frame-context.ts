/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A compiled module's own page (nexus.PageServer), drawn in a same-origin
// frame inside the shell. The module serves it under /r/<slug>/ (person
// /r/me/<slug>/, console /r/cp/<slug>/); the shell's screens for it are
// /apps/frame/<path under /r/> and /cp/apps/<slug>/<rest>. What the frame is
// told is docs/SHELL_CONTRACT.md, "Module pages".

export const CONTEXT_MESSAGE = "nexus:context";

export interface FrameContext {
  tenant: string;
  lang: string;
  theme: "light" | "dark";
}

// Unreserved characters only, the rule the backend's ValidateFrame applies, so
// a crafted shell URL cannot frame anything but a page under /r/.
const SEGMENT = /^[A-Za-z0-9._~-]+$/;

/**
 * "/r/" + segments, or null when a segment is not a plain one. The app root
 * keeps its trailing slash so a page's relative links resolve inside the app:
 * one segment is the root of a workspace app, two of a person (me/) or
 * console (cp/) app.
 */
export function framePagePath(segments: readonly string[]): string | null {
  if (!segments.length || segments.some((s) => s === "." || s === ".." || !SEGMENT.test(s))) return null;
  const tree = segments[0] === "me" || segments[0] === "cp" ? 2 : 1;
  if (segments.length < tree) return null;
  return "/r/" + segments.join("/") + (segments.length === tree ? "/" : "");
}

/**
 * The frame's address: the page with the shell screen's own query (a link to
 * one item, ?c=<id>) and the context. ws is the shell's (workspace-from-link)
 * and the context's names are the shell's to set, so neither comes from the URL.
 */
export function frameSrc(path: string, context: FrameContext, query?: URLSearchParams): string {
  const params = new URLSearchParams(query);
  params.delete("ws");
  for (const [k, v] of Object.entries(context)) params.set(k, v);
  return `${path}?${params}`;
}

export function contextMessage(context: FrameContext) {
  return { type: CONTEXT_MESSAGE, tenant: context.tenant, lang: context.lang, theme: context.theme };
}
