/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { Locale } from "../locale";

type Dictionaries = Partial<Record<Locale, Record<string, string>>>;

/**
 * Where an app's translations arrive from.
 *
 * The dictionary used to be one `as const` object built in index.tsx out of
 * twenty-five imports and twenty-five spreads, with five overlay files of about
 * 1381 lines each beside it. Adding an app meant editing all of them, which is
 * why they were among the files app work dragged along with it: the locale
 * files were changed by 21 of the last app commits, and the file that assembles
 * them by nearly as many. Not because anybody wanted a shared dictionary — because
 * there was nowhere else for an app's words to go.
 *
 * Now there is. An app hands its own strings over at import time:
 *
 *     registerDictionary("kiosk", source(kiosk));
 *
 * and a distribution's app does exactly the same, for keys this repository has
 * never heard of. The core dictionary stays compile-time — see core.ts, where
 * TranslationKey comes from — so a typo in a platform key is still a build
 * error. An app key is a string, and t() takes either.
 *
 * Two maps: `sources` holds what each app registered, `registry` is what t()
 * reads, rebuilt on every registration.
 */
const sources = new Map<string, Dictionaries>();
const registry = new Map<string, Dictionaries>();

/** key → the appId that last provided it, per locale. Only used for the warning. */
const claimed = new Map<string, string>();

/**
 * Bumped on every change, so a screen that rendered before an app's words
 * arrived is redrawn when they do. t() reads the registry per lookup, but a
 * React tree does not re-run t() on its own: the provider subscribes to this
 * (see `subscribe`) and hands its consumers a fresh `t` on each bump.
 */
let version = 0;
const listeners = new Set<() => void>();

function rebuild(appId: string): void {
  registry.set(appId, { ...sources.get(appId) });
  version += 1;
  for (const listener of listeners) listener();
}

/**
 * Adds an app's translations to the dictionary.
 *
 * Order does not matter: t() reads the registry per lookup rather than
 * capturing a merged object, and the provider re-renders on registration, so
 * an app registered after the provider mounted is translated from that moment.
 * In practice every app in this repository registers at import time, from the
 * layout of the route that reads its keys, before React renders that route —
 * see apps/index.ts for the list and the reasoning.
 *
 * Registering the same appId twice replaces what it had. Two different apps claiming one key is
 * the case worth hearing about, so that is the one warned about — in
 * development only, because a warning nobody can act on in a production console
 * is noise.
 */
export function registerDictionary(appId: string, dictionaries: Dictionaries): void {
  if (process.env.NODE_ENV !== "production") {
    for (const [locale, entries] of Object.entries(dictionaries)) {
      for (const key of Object.keys(entries ?? {})) {
        const id = `${locale}:${key}`;
        const previous = claimed.get(id);
        if (previous && previous !== appId) {
          console.warn(`i18n: ${appId} overrides ${key} (${locale}), which ${previous} also provides`);
        }
        claimed.set(id, appId);
      }
    }
  }
  sources.set(appId, dictionaries);
  rebuild(appId);
}

/**
 * What the registered apps say for this key in this language, if any.
 *
 * Last registration wins on a collision, matching how the spread that this
 * replaced behaved: the addon listed later in index.tsx overwrote the earlier.
 */
export function lookup(locale: Locale, key: string): string | undefined {
  for (const dictionaries of registry.values()) {
    const text = dictionaries[locale]?.[key];
    if (text !== undefined) return text;
  }
  return undefined;
}

/** For useSyncExternalStore: called on every registration. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The registry's change counter — a snapshot that differs whenever t() would. */
export function getVersion(): number {
  return version;
}

/**
 * Turns an addon — authored key-major, `{ "a.b": { mn, en } }` — into the
 * locale-major shape the registry holds.
 *
 * The two shapes exist for two different readers. An addon is written and
 * reviewed by a person, who wants a term's languages side by side; an overlay
 * is written by the generator, one language at a time. Neither should have to
 * change to suit the other.
 */
export function source(addon: Record<string, Partial<Record<Locale, string>>>): Dictionaries {
  const out: Dictionaries = {};
  for (const [key, translations] of Object.entries(addon)) {
    for (const [locale, text] of Object.entries(translations)) {
      if (text === undefined) continue;
      (out[locale as Locale] ??= {})[key] = text;
    }
  }
  return out;
}
