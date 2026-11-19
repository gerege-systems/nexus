/**
 * App screens are drawn in the deployment's own colour (src/shared/brand-accent).
 */
import { expect, test } from "vitest";
import { render } from "@testing-library/react";
import { BrandAccent, normaliseHex, readableOn } from "@/shared/brand-accent";
import { BrandProvider } from "@/shared/brand-context";
import { DEFAULT_BRAND } from "@/shared/brand";
import { brandFromEnv } from "@/shell/brand-env";
import { I18nProvider } from "@/shared/i18n";

test("only a hex colour is taken, in its long lower-case form", () => {
  expect(normaliseHex("#3A6DFF")).toBe("#3a6dff");
  expect(normaliseHex(" #abc ")).toBe("#aabbcc");
  expect(normaliseHex("blue")).toBeNull();
  expect(normaliseHex("#3a6dff; background: red")).toBeNull();
  expect(normaliseHex(undefined)).toBeNull();
});

test("the text on the accent is whichever of white or near-black reads better", () => {
  expect(readableOn("#3a6dff")).toBe("#ffffff");
  expect(readableOn("#1869eb")).toBe("#ffffff");
  expect(readableOn("#ffd400")).not.toBe("#ffffff");
});

function renderWith(accentColor: string) {
  return render(
    <I18nProvider>
      <BrandProvider brand={{ ...DEFAULT_BRAND, accentColor }}>
        <BrandAccent>
          <span>child</span>
        </BrandAccent>
      </BrandProvider>
    </I18nProvider>,
  );
}

test("the subtree carries the brand colour as a custom property", () => {
  const { container } = renderWith("#3A6DFF");
  const scope = container.querySelector(".brand-accent") as HTMLElement;
  expect(scope).not.toBeNull();
  expect(scope.style.getPropertyValue("--brand-accent")).toBe("#3a6dff");
  expect(scope.style.getPropertyValue("--brand-on-accent")).toBe("#ffffff");
});

test("a colour that is not one leaves the theme's accent alone", () => {
  const { container } = renderWith("not-a-colour");
  expect(container.querySelector(".brand-accent")).toBeNull();
  expect(container.textContent).toBe("child");
});

test("a pasted theme without BRAND_THEME_COLOR keeps its own accent; an explicit colour still wins", () => {
  const env = (vars: Record<string, string>) => brandFromEnv(vars as unknown as NodeJS.ProcessEnv).accentColor;
  expect(env({})).toBe(DEFAULT_BRAND.accentColor);
  expect(env({ BRAND_THEME_CSS: ":root{--accent:red}" })).toBe("");
  expect(env({ BRAND_THEME_CSS_FILE: "/brand/theme.css", BRAND_THEME_COLOR: "#1d4ed8" })).toBe("#1d4ed8");
});
