/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { base } from "./base";
import { web } from "./web";
import { access } from "./addons/access";
import { join } from "./addons/join";
import { app_store } from "./addons/app_store";
import { appearance } from "./addons/appearance";
import { auth } from "./addons/auth";
import { core } from "./addons/core";
import { home } from "./addons/home";
import { work } from "./addons/work";
import { line } from "./addons/line";
import { emailverify } from "./addons/emailverify";
import { contactVerify } from "./addons/contact-verify";
import { ai } from "./addons/ai";
import { website } from "./addons/website";
import { audit } from "./addons/audit";
import { modules } from "./addons/modules";
import { board } from "./addons/board";
import { messages } from "./addons/messages";
import { partners } from "./addons/partners";
import { offerings } from "./addons/offerings";
import { details } from "./addons/details";

/**
 * The platform's own dictionary, assembled at compile time.
 *
 * `base` and `web` are the shared ones: a term that more than one screen shows
 * belongs there, never duplicated per screen. The rest are the platform's areas
 * — signing in, access control, the app store, the control plane, appearance,
 * email verification, the module chrome and the public site.
 *
 * Keys read `<module>.<kind>.<term>`, where kind classifies the term the way
 * Odoo does — field (a data label), action (a button), menu, state (a selection
 * value), model (a business object), view (screen copy) or message (something
 * said to the user).
 *
 * The apps are not here. They register their own words at runtime through
 * registry.ts, which is what stopped this file from being edited by every app
 * that needed a heading. Three of the platform's own areas register the same
 * way — the operator console (addons/cp, 52 KB read only under /cp), the
 * developer console (addons/developer, under /dev) and the installer
 * (addons/setup, under /setup) — because this object is in every page's chunk,
 * the signed-out landing page included, and those screens are the ones almost
 * nobody who pays for that chunk ever opens. They are registered from their
 * routes' layouts through src/shared/i18n/apps/{cp,developer,setup}.ts. Their keys are
 * still audited with the rest (scripts/i18n-check.mjs).
 *
 * What is kept from the old arrangement is the part that was worth keeping:
 * this object is `as const`, so TranslationKey below is the exact set of
 * platform keys and a typo in one is a build error rather than a key rendered
 * at somebody. tests/first-load-weight.test.ts keeps the three from creeping
 * back in.
 */
export const coreDictionary = {
  ...base,
  ...web,
  ...access,
  ...join,
  ...appearance,
  ...app_store,
  ...auth,
  ...home,
  ...work,
  ...line,
  ...core,
  ...emailverify,
  ...contactVerify,
  ...ai,
  ...website,
  ...audit,
  ...modules,
  ...board,
  ...messages,
  ...partners,
  ...offerings,
  ...details,
} as const;

/** Every key the platform itself defines. An app's key is an ordinary string. */
export type TranslationKey = keyof typeof coreDictionary;
