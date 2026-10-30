/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * Every dictionary this build carries that is not part of core.ts, and where
 * each one is registered from.
 *
 * Nothing at runtime imports this file. It used to be imported by
 * src/shared/i18n/index.tsx for its side effects, which put all eight app
 * dictionaries — about 128 KB of source — into the shared chunk of every page,
 * the signed-out landing page included, for keys that page never reads. Each
 * module below calls registerDictionary at its top level, so importing one
 * from a route's layout registers it before that route renders and nowhere
 * else (src/shared/i18n/registry.ts explains how a language fetched earlier still
 * attaches to it). tests/first-load-weight.test.ts fails the build if this
 * barrel, or any of its members other than storefront, is imported from
 * index.tsx or core.ts again.
 *
 *   storefront    src/shared/i18n/index.tsx — src/features/landing/Storefront.tsx is
 *                 the signed-out page, so this one is in every chunk by design
 *   documents     app/documents, app/module/documents
 *   esign         app/module/documents (batch, hsm, logs, pdf, placement,
 *                 rails read src/features/esign); app/esign only redirects
 *   reports       app/reports, app/module/documents (reports re-exports it)
 *   integrations  app/settings/integrations
 *   kiosk         app/kiosk, app/kiosk-admin, app/kiosk-directory,
 *                 app/module/kiosk, app/module/kiosk-directory
 *   urtuu         app/module/urtuu
 *   appstore      app/module/appstore (App Publishing)
 *   bank          app/module/bank (the wallet and its back office)
 *   miniapp       app/module/miniapp (a person's launcher, the developer
 *                 console and the operator's review queue)
 *   sso_clients   app/sso-clients, app/module/sso-clients, app/dev/apps
 *                 (re-exports those screens), app/oauth (consent reads oauth.*)
 *   cp            app/cp via ControlPlaneDictionary.tsx, app/dev via
 *                 DeveloperDictionary.tsx
 *                 (src/features/console/Console frames both)
 *   developer     app/dev via DeveloperDictionary.tsx
 *   setup         src/features/console/SetupWizard (the console's first-run door)
 *   pay           app/pay (the public «pay with the app» pages)
 *
 * A distribution's own frontend entry registers more dictionaries the same way,
 * without touching this file, index.tsx or core.ts. This barrel stays as the
 * list on record and as the one import a test or a tool can use to load every
 * dictionary at once.
 *
 * Contacts, products, inventory, billing, gov and appstore_modules were
 * removed on 2026-08-21. Documents later returned only as a gated frontend
 * bundle; its module, migrations and API still live in client-gerege-nexus.
 */

import "./appstore";
import "./bank";
import "./cp";
import "./developer";
import "./documents";
import "./esign";
import "./integrations";
import "./kiosk";
import "./miniapp";
import "./pay";
import "./reports";
import "./setup";
import "./sso_clients";
import "./storefront";
import "./urtuu";
