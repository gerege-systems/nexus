import { Fragment } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { BrandAccent } from "@/shared/brand-accent";
import SiteFooter from "@/features/landing/site-footer";
import SiteHeader from "@/features/landing/site-header";
import Storefront from "@/features/landing/storefront";
import { sectionNodes } from "@/features/landing/sections";
import { HOME_MENU, SECTION_LINKS, landingSectionsFromEnv, storefrontPlacementFromEnv } from "@/shared/landing";
import { servicesFromEnv } from "@/features/landing/services-data";
import { siteStateOnServer } from "@/shared/setup";
import { signInOnServer } from "@/features/auth/sign-in";
import { fetchStorefrontOnServer } from "@/features/store/storefront";

/**
 * The public landing page — the first screen a visitor sees before signing in.
 *
 * It is composed rather than written out: each section is a self-contained
 * piece of the argument the site makes, so this file keeps working without
 * knowing what is inside them.
 *
 * The 2026-10 design reads as one long page, and its menu jumps within it
 * (`HOME_MENU`). The older sections that have a page of their own
 * (app/architecture, /platform, /trust — `SECTION_LINKS`, see
 * src/features/landing/section-screen.tsx) stay on that page instead, unless the
 * menu jumps to them here.
 *
 * The default order answers questions in the order they are asked. What is
 * this. What do I get. What is underneath it.
 *
 * Which sections a deployment shows, and in what order, is its own
 * (`LANDING_SECTIONS` — see src/shared/landing.ts). The reasoning above is the
 * default's, not a rule: a deployment that is only an identity provider is
 * making a shorter argument and should be allowed to make it.
 *
 * # The store
 *
 * A deployment carrying the app-store modules answers a different question. Its
 * visitor is not asking what the platform is; they are asking what is in the
 * catalogue. So that deployment gets the catalogue, and the platform's argument
 * gives way to it.
 *
 * Which page that is gets decided here, on the server, before anything is sent.
 * It was briefly decided in the browser instead, and that was wrong twice over:
 * a visitor saw the platform page and then watched it turn into a shop, and
 * anything that does not run JavaScript — every crawler — only ever saw the
 * first of those. A catalogue nobody can find is not much of a shop.
 *
 * It stays a run-time question rather than a build-time one, though: one image
 * serves every deployment, so the image cannot know which one it is. The
 * deployment says where its API is (`API_INTERNAL_URL`) and this asks.
 */

// Rendered per request, not prerendered at build.
//
// Which product this deployment is depends on an environment variable, and a
// build has no environment: prerendering baked the platform page into the image
// and served it to the first visitor after every deploy — for a full minute,
// until the first revalidation replaced it with the shop. A page that is wrong
// exactly when somebody first looks at it is wrong.
//
// The render is cheap and the fetch behind it is not repeated: it carries its
// own 60-second cache, so the API is asked once a minute however many people
// arrive.
export const dynamic = "force-dynamic";

export default async function LandingPage() {
  // Three questions of the same API, asked together: one page render, one wait.
  const [apps, signIn, site] = await Promise.all([
    fetchStorefrontOnServer(),
    signInOnServer(),
    siteStateOnServer(),
  ]);
  // Until the console opens the site — before its first-run wizard and after —
  // everything this page would say is false: nobody can sign in, and the store
  // cannot be installed from. /opening says so, and points whoever runs the
  // site at the admin console.
  if (site !== "open") redirect("/opening");
  // Read on the server and handed down, for the reason app/layout.tsx reads the
  // brand there: `process.env` in the browser holds only what the build inlined.
  const sections = landingSectionsFromEnv();
  // session_token is httpOnly but rides on this request (same origin as /api).
  const signedIn = (await cookies()).has("session_token");
  const nodes = sectionNodes(sections, signIn, false, signedIn);
  // A section with a page of its own is left to that page, unless the menu
  // jumps to it here (HOME_MENU).
  const here = sections.filter((section) => HOME_MENU[section] || !SECTION_LINKS[section]);

  // BrandAccent: the page is drawn in the deployment's own colour
  // (BRAND_THEME_COLOR), the way an app screen is — the front door is the
  // first of the deployment's screens anybody sees. app/landing.css.
  return (
    <BrandAccent className="lx">
      <div id="top">
        <SiteHeader sections={sections} signedIn={signedIn} />
        <main>
          {apps && storefrontPlacementFromEnv() === "top" ? (
            <Storefront apps={apps} />
          ) : (
            here.map((section) => (
              <Fragment key={section}>
                {nodes[section]}
                {/* LANDING_STOREFRONT=below: the catalogue right under the hero. */}
                {apps && section === "hero" && <Storefront apps={apps} hero={false} />}
              </Fragment>
            ))
          )}
        </main>
        <SiteFooter sections={sections} services={servicesFromEnv()} />
      </div>
    </BrandAccent>
  );
}
