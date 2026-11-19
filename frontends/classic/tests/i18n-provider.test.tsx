/**
 * The dictionary as a reader gets it: the real provider and the real `t()`.
 *
 * Every screen test in this suite replaces @/shared/i18n with the double in
 * helpers/i18n, where a key answers with itself. That is right for them, and it
 * left the function every screen calls untested: which language a reader gets,
 * what an English reader sees for a key nobody translated, what `{brand}`
 * becomes, and whose wording wins when a deployment wrote its own.
 *
 * Expected text is read from the dictionary rather than written here, so
 * improving a sentence does not fail this file; the sentences that exercise
 * the placeholders are this file's own, registered as an app registers its.
 */
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test } from "vitest";

import type { BrandCopy } from "@/shared/brand-copy";
import { DEFAULT_EID_PROVIDER } from "@/shared/eid-provider";
import { I18nProvider, useI18n } from "@/shared/i18n";
import { coreDictionary } from "@/shared/i18n/core";
import { registerDictionary, source } from "@/shared/i18n/registry";

const RETRY = coreDictionary["base.action.retry"];

registerDictionary(
  "i18n-provider-test",
  source({
    "i18ntest.welcome": { mn: "{brand}-д тавтай морил, {who}", en: "Welcome to {brand}, {who}" },
    "i18ntest.identity": { mn: "{eid} · {eid_ca} · {eid_host}", en: "{eid} · {eid_ca} · {eid_host}" },
    "i18ntest.english_only": { en: "Only in English" },
  }),
);

function mount(props: { brand?: string; copy?: BrandCopy } = {}) {
  function Provider({ children }: { children: ReactNode }) {
    return <I18nProvider {...props}>{children}</I18nProvider>;
  }
  return renderHook(() => useI18n(), { wrapper: Provider }).result;
}

afterEach(() => {
  // jsdom keeps both between tests in a file; the stored choice is cleared by tests/setup.ts.
  document.cookie = "locale=; path=/; max-age=0";
  document.documentElement.lang = "";
});

test("a reader who has chosen nothing reads Mongolian, and the page says so", () => {
  const i18n = mount();
  expect(i18n.current.locale).toBe("mn");
  expect(i18n.current.t("base.action.retry")).toBe(RETRY.mn);
  expect(document.documentElement.lang).toBe("mn");
});

test("a stored English choice is applied on mount: English words, an English page", () => {
  localStorage.setItem("locale", "en");
  const i18n = mount();
  expect(i18n.current.locale).toBe("en");
  expect(i18n.current.t("base.action.retry")).toBe(RETRY.en);
  expect(document.documentElement.lang).toBe("en");
});

test("a stored value that is not one of the two languages is ignored", () => {
  localStorage.setItem("locale", "fr");
  const i18n = mount();
  expect(i18n.current.locale).toBe("mn");
  expect(i18n.current.t("base.action.retry")).toBe(RETRY.mn);
});

test("choosing a language is kept where the browser and the server each look", () => {
  const i18n = mount();
  act(() => i18n.current.setLocale("en"));
  expect(i18n.current.locale).toBe("en");
  expect(i18n.current.t("base.action.retry")).toBe(RETRY.en);
  expect(localStorage.getItem("locale")).toBe("en");
  // The cookie is what the server reads for the tab's title (src/app/layout.tsx).
  expect(document.cookie).toContain("locale=en");
  expect(document.documentElement.lang).toBe("en");
});

test("{brand} and the identity service reach every sentence without being passed", () => {
  const { t } = mount({ brand: "Тест" }).current;
  expect(t("i18ntest.welcome", { who: "Болд" })).toBe("Тест-д тавтай морил, Болд");
  expect(t("i18ntest.identity")).toBe(`${DEFAULT_EID_PROVIDER.name} · ${DEFAULT_EID_PROVIDER.caName} · ${DEFAULT_EID_PROVIDER.host}`);
});

test("a caller's own value wins, a missing one is left visible, and a value is never read as a pattern", () => {
  const { t } = mount({ brand: "Тест" }).current;
  expect(t("i18ntest.welcome", { who: "Болд", brand: "Өөр апп" })).toBe("Өөр апп-д тавтай морил, Болд");
  expect(t("i18ntest.welcome")).toBe("Тест-д тавтай морил, {who}");
  // String.replace would print "$&" as the placeholder it replaced.
  expect(t("i18ntest.welcome", { who: "$&" })).toBe("Тест-д тавтай морил, $&");
});

test("a key with no Mongolian reads in English, and a key nobody defines reads as itself", () => {
  const { t } = mount().current;
  expect(t("i18ntest.english_only")).toBe("Only in English");
  expect(t("i18ntest.nobody_wrote_this")).toBe("i18ntest.nobody_wrote_this");
});

test("a deployment's own wording wins for its key in its language only, and its name reaches {brand}", () => {
  const copy: BrandCopy = { "base.action.retry": { en: "Once more" }, "brand.name": { en: "Acme" } };
  const i18n = mount({ brand: "Тест", copy });
  // English was all the deployment wrote: a Mongolian reader reads what they always did.
  expect(i18n.current.t("base.action.retry")).toBe(RETRY.mn);
  expect(i18n.current.t("i18ntest.welcome", { who: "Болд" })).toBe("Тест-д тавтай морил, Болд");
  act(() => i18n.current.setLocale("en"));
  expect(i18n.current.t("base.action.retry")).toBe("Once more");
  expect(i18n.current.t("i18ntest.welcome", { who: "Bold" })).toBe("Welcome to Acme, Bold");
});

test("an app's words that arrive after the screen was drawn redraw it", () => {
  const i18n = mount();
  const before = i18n.current.t;
  expect(before("i18ntest.late")).toBe("i18ntest.late");
  act(() => registerDictionary("i18n-provider-test-late", source({ "i18ntest.late": { mn: "Хожим ирсэн", en: "Arrived late" } })));
  // A fresh t() is what re-renders the screens that hold the old one.
  expect(i18n.current.t).not.toBe(before);
  expect(i18n.current.t("i18ntest.late")).toBe("Хожим ирсэн");
});
