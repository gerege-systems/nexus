import "./globals.css";
import "./field-focus.css";
import "./tabs.css";
import "./board-area.css";
import "./shell-head.css";
import "./fonts.css";
import type { Metadata, Viewport } from "next";
import React from "react";

import { cookies, headers } from "next/headers";

import Providers from "./providers";
import { brandFromEnv } from "@/shell/brand-env";
import { brandCopyFromEnv } from "@/shared/brand-copy";
import { brandThemeFromEnv } from "@/shell/brand-theme";
import { normaliseHex, readableOn } from "@/shared/brand-colour";
import { localizedBrand } from "@/shared/brand";
import { DEFAULT_LOCALE, LOCALE_KEY } from "@/shared/locale";

/**
 * Rendered per request, because the deployment's name is not the build's to
 * know.
 *
 * Without this the shell's HTML — title, description, launcher name, chrome
 * colour — would be produced by `next build` and carried inside the image, and
 * an image carrying a name is an image one customer owns. It is the same
 * reasoning `src/shared/api/base.ts` sets out for the address, and it costs the same
 * thing: the static HTML for these screens is no longer prebuilt. Cheap here,
 * because there was little to prebuild. Every screen under this layout is
 * either behind a session or already rendered per request (the landing page
 * fetches the storefront on the server), so what was being cached was the empty
 * frame around them.
 */
export const dynamic = "force-dynamic";

/**
 * The typefaces, actually loaded: Manrope for the words and IBM Plex Mono for
 * code, the 2026-10 design's pair, on every screen (app/fonts.css).
 *
 * `globals.css` once named Inter and no build ever fetched it, so the platform
 * looked different on every machine; these are npm packages (Fontsource),
 * served from this origin — no build-time fetch from Google Fonts. `cyrillic-ext` is not optional: Ө (U+04E8) and
 * Ү (U+04AE) live there, and a build that ships only `latin` drops both to a
 * fallback face mid-word.
 */
export async function generateMetadata(): Promise<Metadata> {
  // The name in the reader's language, when the deployment wrote one. The
  // language comes from the cookie the switcher sets (src/shared/i18n): metadata is
  // produced on the server, where localStorage does not exist, and a page read
  // in English inside a Mongolian-titled tab is the same mismatch the header
  // had.
  const locale = (await cookies()).get(LOCALE_KEY)?.value || DEFAULT_LOCALE;
  const brand = localizedBrand(brandFromEnv(), brandCopyFromEnv(), locale);
  return {
    title: brand.name,
    description: brand.description,
    // Apple reads none of the manifest: on iOS the name under the icon and the
    // status bar are decided by these instead. The short name is what there is
    // room for under an icon.
    appleWebApp: { capable: true, title: brand.shortName, statusBarStyle: "default" },
    // The tab icon and the one iOS puts on a home screen. A deployment that
    // named its own gets it in both places; one that did not keeps the files
    // this image was built with.
    //
    // The favicon moved from app/favicon.ico to public/ for this. As a file
    // convention Next emits a <link rel="icon"> for it unconditionally, so a
    // deployment that named its own ended up with two of them — the built-in
    // one and the brand's — and which the browser drew was a coin toss. In
    // public/ it is an ordinary file at the same address, named here when
    // nothing overrides it, so there is exactly one either way.
    icons: brand.iconUrl ? { icon: brand.iconUrl, apple: brand.iconUrl } : { icon: "/favicon.ico", apple: "/icons/apple-touch-icon.png" },
    // Both spellings, because the standard one is not yet the only one that
    // works. `appleWebApp.capable` above emits only `mobile-web-app-capable` —
    // the name every current browser reads, and the one Chrome warns about the
    // absence of. Safari on iOS still honours nothing but Apple's prefixed
    // name for a standalone launch, and it is not written by anything in the
    // metadata API, so it is written here. It can go when iOS reads the
    // unprefixed name.
    other: { "apple-mobile-web-app-capable": "yes" },
  };
}

export function generateViewport(): Viewport {
  return { themeColor: brandFromEnv().themeColor };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The per-request nonce proxy.ts put in the Content-Security-Policy. Next
  // stamps it on the scripts it emits; this is the one script written by hand.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // The same cookie generateMetadata reads, so the language and direction the
  // server sends are the ones the reader chose; src/shared/i18n keeps them in step
  // after that.
  const locale = (await cookies()).get(LOCALE_KEY)?.value || DEFAULT_LOCALE;
  // The deployment's look — the theme editor's attributes and pasted tokens;
  // see src/shell/brand-theme.ts. The default is this platform's own.
  const theme = brandThemeFromEnv();
  return (
    // I18nProvider keeps <html lang> in step with the selected locale.
    // suppressHydrationWarning на <html>: public/theme-init.js нь React
    // ачаалахаас өмнө `dark` ангийг нэмдэг тул сервер илгээсэн className
    // болон бодит DOM-ынх нэг байхаа болино. Энэ бол яг тэр хүлээгдэж буй
    // зөрүү — өөр юуг ч нуухгүй: зөвхөн энэ элементийн атрибутад үйлчилнэ.
    // data-style="nexus": the platform's own shape in the design system — the
    // library's controls, cards and tables take the radii, heights and weights
    // this codebase settled on (see @gerege-systems/ui component-styles.css).
    <html lang={locale} {...theme.attributes} suppressHydrationWarning>
      <head>
        {/*
          Read before anything is painted, so a reader who chose dark never
          sees the light page first. It has to be a plain <script> and it has
          to be here: next/script's beforeInteractive does not block the first
          paint, and ThemeProvider runs a whole hydration too late. See
          public/theme-init.js.
        */}
        {/*
          eslint-disable-next-line @next/next/no-sync-scripts --
          Blocking is the feature. The rule guards against synchronous scripts
          that delay the first paint; this one has to run before it, and the
          file is ~700 bytes served from this origin.
        */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme-init.js" nonce={nonce} />
      </head>
      {/* The deployment's colour on every screen, not only the landing page's
          (BrandAccent, app/app-screens.css): one brand, one accent. An accent a
          person chose in Settings → Appearance still wins; a deployment with a
          pasted theme and no BRAND_THEME_COLOR keeps the theme's (Brand.accentColor). */}
      <body {...brandAccentBody(brandFromEnv().accentColor)}>
        <Providers brand={brandFromEnv()} copy={brandCopyFromEnv()}>
          {children}
        </Providers>
        {/* Last in the document on purpose: it must follow every stylesheet
            link in <head> to win the cascade. style-src allows inline styles
            (proxy.ts), and the text is a token block, not markup. */}
        {theme.css && (
          <style id="brand-theme" nonce={nonce}>
            {theme.css}
          </style>
        )}
      </body>
    </html>
  );
}

function brandAccentBody(colour: string): React.HTMLAttributes<HTMLBodyElement> {
  const hex = normaliseHex(colour);
  if (!hex) return {};
  return { className: "brand-accent", style: { "--brand-accent": hex, "--brand-on-accent": readableOn(hex) } as React.CSSProperties };
}
