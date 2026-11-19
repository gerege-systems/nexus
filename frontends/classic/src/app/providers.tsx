"use client";

import React, { Suspense } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

import { isPublicPath } from "@/shell/public-routes";
import { ReturnBar } from "@/shell/return-bar";
import { ShellLoading } from "@/shell/shell-loading";
import { WorkspaceFromLink } from "@/shell/workspace-from-link";
import { FreshSignInSheet } from "@/features/auth/fresh-sign-in-sheet";
import { DesignSystemProvider, Toaster, TooltipProvider, mnStrings } from "@gerege-systems/ui";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shell/theme";
import { BrandProvider } from "@/shared/brand-context";
import type { Brand } from "@/shared/brand";
import type { BrandCopy } from "@/shared/brand-copy";
import { useServiceWorker } from "@/shared/pwa";

// The signed-in frame — the rail and the panel, Work's and the board's frames,
// the search, the bell, the workspace switcher — was a static import here, so
// the front page, /login, the docs and the consoles downloaded all of it to
// draw none of it. It is fetched when an address behind the door is drawn.
const Shell = dynamic(() => import("@/shell/layout"), { loading: () => <ShellLoading /> });

/**
 * A public address is drawn as the shell itself draws one (shell/layout, the
 * `isPublic` return): the way back to where the person came from, and the page.
 * Everything else gets the shell. The rule is one function, isPublicPath, asked
 * here and there.
 */
function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (isPublicPath(pathname))
    return (
      <>
        <ReturnBar />
        {children}
      </>
    );
  return <Shell>{children}</Shell>;
}

/**
 * Everything under the document that has to run in the browser.
 *
 * This used to be the root layout itself, which was a client component so the
 * providers could live in it. The brand is what split them: it is read from the
 * environment at request time, and only a server component can read it, so the
 * root became one and this file took the providers. The file comment there
 * once called that split larger than the metadata warranted — it was, for
 * metadata; a name the image is not allowed to know is a different bargain.
 *
 * The brand is passed down rather than fetched: it is in the first byte of HTML
 * the server sends, so no screen shows one product's name and then swaps it.
 * The deployment's wording travels the same way and for the same reason.
 */
export default function Providers({ brand, copy, children }: { brand: Brand; copy: BrandCopy; children: React.ReactNode }) {
  // The worker that makes the platform installable (src/shared/pwa, public/sw.js).
  useServiceWorker();
  // The brand name reaches every translation as {brand}; see src/shared/i18n. I18n is
  // the outer provider because the name itself is translatable — BrandProvider
  // resolves it against the language being read.
  return (
    <I18nProvider brand={brand.name} eid={brand.eid} copy={copy}>
      <BrandProvider brand={brand} copy={copy}>
        <ThemeProvider>
          {/* The design system's own strings (aria-labels, "Close", pagination
              words) in Mongolian; the platform's copy stays in src/shared/i18n. */}
          <DesignSystemProvider strings={mnStrings}>
            <TooltipProvider>
              <Frame>{children}</Frame>
              {/* A link naming its organisation (?ws=) asks, then opens there (shell/workspace-from-link). */}
              <Suspense fallback={null}>
                <WorkspaceFromLink />
              </Suspense>
              {/* Every console action refused for an old session opens this
                  and is retried after it (src/shared/api/client.ts). */}
              <FreshSignInSheet />
              <Toaster />
            </TooltipProvider>
          </DesignSystemProvider>
        </ThemeProvider>
      </BrandProvider>
    </I18nProvider>
  );
}
