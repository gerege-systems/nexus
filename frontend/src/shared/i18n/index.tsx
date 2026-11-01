"use client";

import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { DEFAULT_BRAND } from "../brand";
import type { BrandCopy } from "../brand-copy";
import { DEFAULT_EID_PROVIDER, type EIDProvider } from "../eid-provider";
import { coreDictionary, type TranslationKey } from "./core";
import { addLocale, getVersion, lookup, subscribe } from "./registry";
import { loadLocaleBundle } from "./locales";

// Imported for its side effect: the storefront registers its words at import
// time. It is the one app dictionary the shell itself reads — the signed-out
// landing page (src/features/landing/Storefront.tsx) is a storefront — so it
// belongs in every page's chunk. Every other app registers from the layout of
// the route that renders it; see apps/index.ts for the list and the reasoning.
// tests/first-load-weight.test.ts keeps the others from creeping back here.
import "./apps/storefront";

// The type and the two constants live in src/shared/locale.ts, which carries no
// "use client": the server reads them too, and a value imported from a client
// module reaches a server component as a stub rather than as itself.
export type { Locale } from "../locale";
import { DEFAULT_LOCALE as DEFAULT_LOCALE_VALUE, LOCALE_KEY, directionOf, type Locale } from "../locale";

/**
 * Mongolian plus the six official languages of the United Nations, in the UN's
 * own alphabetical order. The list is deliberately a policy rather than a
 * wishlist: every entry here is one more column every future translation has to
 * fill, so growing it is a decision, not a convenience.
 */
export const LOCALES: { code: Locale; label: string; rtl?: boolean }[] = [
  { code: "mn", label: "Монгол" },
  { code: "ar", label: "العربية", rtl: true },
  { code: "zh", label: "中文" },
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "ru", label: "Русский" },
  { code: "es", label: "Español" },
];

/**
 * What a fresh install offers: Mongolian, the source language, and English, the
 * one every translation falls back to. These two cannot be switched off — that
 * is what keeps "turn everything off" from being a reachable state, so no guard
 * against an empty language list is needed anywhere else.
 *
 * The remaining five are opt-in per device from Settings → Appearance. They are
 * shipped but not offered, because the dictionary is not fully translated into
 * them yet: an untranslated term falls back to English (see `t` below), and
 * that is a reasonable screen to hand someone who asked for French, but not one
 * to hand everybody by default.
 */
export const DEFAULT_LOCALES: Locale[] = ["mn", "en"];
const OPTIONAL_LOCALES: Locale[] = LOCALES.map((l) => l.code).filter((code) => !DEFAULT_LOCALES.includes(code));

const STORAGE_KEY = LOCALE_KEY;
const ENABLED_STORAGE_KEY = "locales.enabled";
const DEFAULT_LOCALE = DEFAULT_LOCALE_VALUE;

export type { TranslationKey };

/**
 * A key t() will resolve.
 *
 * A platform key is checked at compile time; an app key is a string, because
 * the app that defines it may not be in this repository. `(string & {})`
 * rather than `string` so the union still offers the platform keys to an
 * editor completing one.
 *
 * Named rather than written out at each use because screens declare keys in
 * data as well as passing them to t() — a resource registry that types its
 * labels `TranslationKey` compiles only for apps that live here, which is the
 * one thing a shell shared by every distribution must not require.
 */
export type DictionaryKey = TranslationKey | (string & {});

interface I18nValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** Locales offered in the switchers: the two defaults plus whatever is on. */
  availableLocales: Locale[];
  /** Turn one of the optional locales on or off. The defaults ignore this. */
  setLocaleEnabled: (locale: Locale, enabled: boolean) => void;
  /**
   * A platform key is checked at compile time; an app key is a string, because
   * the app that defines it may not be in this repository. `(string & {})`
   * rather than `string` so the union still offers the platform keys.
   */
  t: (key: DictionaryKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

const ALL_CODES = LOCALES.map((entry) => entry.code);

function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (ALL_CODES as string[]).includes(value);
}

/**
 * `brand` is the deployment's product name, and every translation may use it as
 * `{brand}`.
 *
 * The name used to be written into the strings themselves — nineteen entries in
 * the dictionary and their overlays in five more languages all said "Gerege
 * Nexus" — which made a rebrand a translation job in seven languages. It is a
 * variable now, and one nobody has to pass: a sentence that names the product
 * is ordinary prose, and asking every caller to hand `t()` the same value would
 * mean the one that forgot renders "{brand}" at somebody.
 *
 * It has a default so that a provider mounted without one — a test, a harness —
 * still reads as this product rather than as plumbing.
 *
 * `copy` is the deployment's own wording, from `BRAND_COPY_FILE`. A name is not
 * always the whole difference between two deployments: one that positions
 * itself differently says so in prose, and prose is not a variable. Overrides
 * are matched per key *and* per locale, so supplying English does not put
 * English in front of a Mongolian reader — it leaves that language reading as
 * it did, which is the honest state for a translation nobody has written yet.
 */
export function I18nProvider({
  brand = DEFAULT_BRAND.name,
  eid = DEFAULT_EID_PROVIDER,
  copy = {},
  children,
}: {
  brand?: string;
  /**
   * The identity service, offered to every key the way the brand is: `{eid}`
   * is its name, `{eid_ca}` its certificate authority, `{eid_host}` the CA's
   * host. A deployment switching between Gerege ID and e-ID Mongolia would
   * otherwise be a translation job in seven languages — see src/shared/eid-provider.ts.
   */
  eid?: EIDProvider;
  copy?: BrandCopy;
  children: React.ReactNode;
}) {
  // Server and first client render must agree, so the stored preference is
  // applied in an effect rather than during initial state.
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  const [extraLocales, setExtraLocales] = useState<Locale[]>([]);
  // The optional languages are fetched, not bundled — see src/shared/i18n/locales.
  // Empty for mn and en, which are authored in the dictionary itself, and empty
  // for the moment between choosing a language and its chunk arriving.
  const [overlay, setOverlay] = useState<Record<string, string>>({});
  // The apps' words live outside React state (src/shared/i18n/registry.ts) and arrive
  // when a route's layout is imported or a language's chunk lands. Neither is a
  // render, so this is what turns "the registry changed" into "hand every
  // consumer a fresh t()". The same getter serves as the server snapshot: the
  // number is never rendered, only compared with itself.
  const registryVersion = useSyncExternalStore(subscribe, getVersion, getVersion);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    let enabled: Locale[] = [];
    try {
      const raw = window.localStorage.getItem(ENABLED_STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        enabled = parsed.filter(isLocale).filter((code) => OPTIONAL_LOCALES.includes(code));
      }
    } catch {
      // A hand-edited or half-written value should cost the user their language
      // list, not the whole shell — fall back to shipping defaults.
      enabled = [];
    }
    setExtraLocales(enabled);
    // Only restore a stored language that is still on offer. Someone who picked
    // French and later switched it off would otherwise be stuck in a language
    // the switcher no longer shows.
    if (isLocale(stored) && (DEFAULT_LOCALES.includes(stored) || enabled.includes(stored))) {
      setLocaleState(stored);
    }
  }, []);

  useEffect(() => {
    const pending = loadLocaleBundle(locale);
    if (!pending) {
      setOverlay({});
      return;
    }
    // A reader who switches languages twice while the network is slow must not
    // end up reading the first choice: a late arrival is dropped rather than
    // applied over the language now being read.
    let current = true;
    void pending.then((bundle) => {
      if (!current) return;
      // The apps' words go into the registry t() already reads; the platform's
      // go into state, because that is what re-renders the screen holding them.
      for (const [appId, entries] of Object.entries(bundle.apps)) {
        addLocale(appId, locale, entries);
      }
      setOverlay(bundle.core);
    });
    return () => {
      current = false;
    };
  }, [locale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    // Arabic reverses the whole layout, so the document direction follows the
    // language rather than being set per component.
    document.documentElement.dir = directionOf(locale);
  }, [locale]);

  const value = useMemo<I18nValue>(() => {
    const availableLocales = ALL_CODES.filter((code) => DEFAULT_LOCALES.includes(code) || extraLocales.includes(code));

    const setLocale = (next: Locale) => {
      window.localStorage.setItem(STORAGE_KEY, next);
      // Also a cookie, because the server has to know: the tab title, the
      // description and the launcher name are metadata, produced before any of
      // this runs, and localStorage is not readable there. Without it a reader
      // in English had an English page inside a Mongolian-titled tab.
      document.cookie = `${STORAGE_KEY}=${next}; path=/; max-age=31536000; samesite=lax`;
      setLocaleState(next);
    };

    const setLocaleEnabled = (target: Locale, enabled: boolean) => {
      if (DEFAULT_LOCALES.includes(target)) return; // mn/en are not switchable
      const next = enabled
        ? ALL_CODES.filter((code) => code === target || extraLocales.includes(code))
        : extraLocales.filter((code) => code !== target);
      window.localStorage.setItem(ENABLED_STORAGE_KEY, JSON.stringify(next));
      setExtraLocales(next);
      // Switching off the language currently being read would leave the user
      // looking at a locale with no way back to it.
      if (!enabled && locale === target) setLocale(DEFAULT_LOCALE);
    };

    // The deployment's name in the language being read, when it wrote one:
    // `{brand}` inside a translated sentence has to agree with the header
    // beside it, and the header follows the same override (src/shared/brand.ts).
    const brandName = copy["brand.name"]?.[locale]?.trim() || brand;

    const t = (key: DictionaryKey, vars?: Record<string, string | number>) => {
      // Entries are authored with mn and en; the other five locales are filled
      // in progressively, so a lookup is widened to "this locale, maybe".
      const entry = (coreDictionary as Record<string, Partial<Record<Locale, string>> | undefined>)[key];
      // The deployment's own wording first, when it wrote this key in this
      // language: it is the most specific statement anybody has made about what
      // this string should say, and the only one made about this deployment.
      //
      // Then the overlay: that is where the generated and reviewed translations
      // for the optional languages live. Then the entry's own locale, then the
      // English source term rather than the key, as gettext does — an
      // untranslated screen reads as English, not as plumbing.
      //
      // An app's words come last of the three sources and by the same rules:
      // registry.lookup already prefers the language asked for, and falls back
      // to the app's English before this does to the key. A key belonging to no
      // app and no core entry renders as itself, which is what it always did.
      let text: string =
        copy[key]?.[locale] ||
        overlay[key] ||
        (entry ? entry[locale] || entry.en : undefined) ||
        lookup(locale, key) ||
        lookup("en", key) ||
        key;
      // The brand is offered to every key, so a string that names the product
      // needs nothing at the call site. A caller that passes its own `brand`
      // still wins — the spread order says so — which is what a screen naming
      // some *other* application would want.
      //
      // Guarded on a brace rather than run unconditionally: almost no entry
      // has a placeholder, `t()` is called for every menu item on every render,
      // and this used to build no regular expression at all when the caller
      // passed no variables.
      //
      // One pass with a replacer function rather than a RegExp per variable:
      // the four standing variables meant four regexes compiled on every call
      // that had a brace, and a replacement string went through
      // String.replace's `$` patterns — a client named "$&" would have been
      // printed as the pattern itself. A function replacer is literal.
      if (text.includes("{")) {
        const values: Record<string, string | number> = {
          brand: brandName,
          eid: eid.name,
          eid_ca: eid.caName,
          eid_host: eid.host,
          ...(vars ?? {}),
        };
        text = text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
      }
      return text;
    };

    return { locale, setLocale, availableLocales, setLocaleEnabled, t };
    // registryVersion is not read inside; it is here so a registration or a
    // fetched language replaces `t`, which is what re-renders the screens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, overlay, extraLocales, brand, eid, copy, registryVersion]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * The provider, but only where nothing above has already mounted one.
 *
 * `app/error.tsx` and `app/not-found.tsx` are children of the root layout and
 * normally render inside its providers. There is one case where they do not:
 * a request that carries a Server Action header this deployment cannot resolve
 * — a scanner posting a made-up `Next-Action`, or a browser still holding the
 * previous build's action id. Next answers that by rendering the boundary
 * without the layout above it, the `useI18n()` guard below throws inside the
 * very screen that exists to show a failure, and the reader gets a bare 500
 * instead of a page. Measured on the deployment: three such 500s in 72 hours,
 * every one of them from a scanner.
 *
 * So the boundaries mount their own provider when they find none. The check
 * costs one context read and keeps the ordinary case — a screen under the
 * layout that threw — reading in the reader's language, with the language they
 * chose, rather than in a second provider's defaults.
 */
export function I18nBoundary({ children }: { children: React.ReactNode }) {
  const context = useContext(I18nContext);
  if (context) return <>{children}</>;
  return <I18nProvider>{children}</I18nProvider>;
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return context;
}
