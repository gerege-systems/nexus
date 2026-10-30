/**
 * The five optional languages must be fetched, not shipped.
 *
 * They are off unless a device switches one on (Settings → Appearance), and yet
 * every page — the signed-out landing page included — used to carry all of
 * them: five core overlays imported by src/shared/i18n/locales/index.ts and five more
 * files per app imported by src/shared/i18n/apps/*.ts. Measured on the deployment,
 * that was one 434 KB chunk (121 KB over the wire) of Arabic, Chinese, French,
 * Russian and Spanish in front of the first paint, for a reader who had asked
 * for none of it.
 *
 * Two assertions, because the bug can come back in two different ways.
 *
 *   1. The words still arrive. A lazy translation that never loads is a worse
 *      bug than a slow page, and it fails silently — t() falls back to English.
 *   2. Nothing imports them eagerly again — that half is in
 *      tests/first-load-weight.test.ts, with the same guard for the other two
 *      things the landing page used to download and not read.
 */

import { expect, test } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";

import { I18nProvider, useI18n } from "@/shared/i18n";
import { documents } from "@/shared/i18n/addons/documents";
// Static, as a route's layout is: the import is the registration, and it has
// to have happened before the test below renders. Kiosk and storefront are imported
// inside their tests instead, because those tests are about what happens when
// a dictionary arrives late.
import DocumentsLayout from "@/app/(apps)/apps/documents/layout";

function Probe({ locale, translationKey }: { locale: string; translationKey: string }) {
  const { t, setLocale, locale: current } = useI18n();
  // Rendered as a button rather than driven from outside, because setLocale is
  // only reachable through the context this is testing.
  return (
    <button type="button" onClick={() => setLocale(locale as never)}>
      {current}:{t(translationKey)}
    </button>
  );
}

test("an optional language's words arrive after it is chosen", async () => {
  // Any translated key will do, and picking one from the overlay itself keeps
  // this test from failing the day somebody renames the key it named.
  const { ru } = await import("@/shared/i18n/locales/ru/core");
  const [key, translated] = Object.entries(ru)[0];
  expect(translated, "the overlay must carry something").toBeTruthy();

  render(
    <I18nProvider>
      <Probe locale="ru" translationKey={key} />
    </I18nProvider>,
  );

  const button = screen.getByRole("button");
  // Mongolian first: the chunk has not been asked for yet.
  expect(button.textContent).toMatch(/^mn:/);
  expect(button.textContent).not.toBe(`mn:${translated}`);

  await act(async () => {
    button.click();
  });

  // waitFor rather than a bare assertion: the chunk is a real fetch, so the
  // language changes first and its words land a tick later. That gap is the
  // behaviour being bought here, not an accident of the test.
  await waitFor(() => expect(button.textContent).toBe(`ru:${translated}`));
});

/*
 * The apps' words are lazy too, the other way round: a dictionary is registered
 * by the layout of the route that reads it (src/shared/i18n/apps/index.ts), not by the
 * provider. Three things have to hold for that to be invisible.
 */

test("a route's layout has its words before its first render", () => {
  // Documents is registered by app/module/documents/layout.tsx, imported at
  // the top of this file the way Next evaluates it: before anything renders.
  const [key, entry] = Object.entries(documents)[0];

  render(
    <I18nProvider>
      <DocumentsLayout>
        <Probe locale="mn" translationKey={key} />
      </DocumentsLayout>
    </I18nProvider>,
  );

  // Synchronous on purpose: no act, no waitFor. The first paint is the one
  // that must not show the key.
  expect(screen.getByRole("button").textContent).toBe(`mn:${entry.mn}`);
});

test("a dictionary registered after the screen rendered redraws it", async () => {
  const { kiosk } = await import("@/shared/i18n/addons/kiosk");
  const [key, entry] = Object.entries(kiosk)[0];

  render(
    <I18nProvider>
      <Probe locale="mn" translationKey={key} />
    </I18nProvider>,
  );
  const button = screen.getByRole("button");
  // Nothing has registered kiosk yet, so the key renders as itself — the
  // state a route's layout exists to prevent, and the one this test starts in.
  expect(button.textContent).toBe(`mn:${key}`);

  await act(async () => {
    // What a kiosk route's layout does at import time. The registry is outside
    // React, so without the provider's subscription this would change nothing
    // on screen until the next unrelated render.
    await import("@/shared/i18n/apps/kiosk");
  });

  expect(button.textContent).toBe(`mn:${entry.mn}`);
});

test("a language chosen before an app registered still reaches the app", async () => {
  const { ru } = await import("@/shared/i18n/locales/ru/storefront");
  const [key, translated] = Object.entries(ru)[0];
  expect(translated, "the overlay must carry something").toBeTruthy();

  render(
    <I18nProvider>
      <Probe locale="ru" translationKey={key} />
    </I18nProvider>,
  );
  const button = screen.getByRole("button");
  await act(async () => {
    button.click();
  });
  // The Russian chunk carries every app's words, storefront's included, and the
  // registry keeps them for an app that has not registered yet.
  await waitFor(() => expect(button.textContent).toBe(`ru:${translated}`));

  await act(async () => {
    // Now the app arrives — a reader in Russian opening /apps/storefront. A
    // registration that replaced the entry would drop the Russian just fetched
    // and fall back to the app's English.
    await import("@/shared/i18n/apps/storefront");
  });

  expect(button.textContent).toBe(`ru:${translated}`);
});
