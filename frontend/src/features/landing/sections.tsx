import type { SignInShape } from "@/features/auth/sign-in";
import { type ReactNode } from "react";

import Applications from "@/features/landing/applications";
import Architecture from "@/features/landing/architecture";
import Audiences from "@/features/landing/audiences";
import CallToAction from "@/features/landing/call-to-action";
import Capabilities from "@/features/landing/capabilities";
import Core from "@/features/landing/core";
import Developers from "@/features/landing/developers";
import Faq from "@/features/landing/faq";
import Hero from "@/features/landing/hero";
import Identity from "@/features/landing/identity";
import Isolation from "@/features/landing/isolation";
import Operator from "@/features/landing/operator";
import PlatformDepth from "@/features/landing/platform-depth";
import Proof from "@/features/landing/proof";
import Reliability from "@/features/landing/reliability";
import Security from "@/features/landing/security";
import Services from "@/features/landing/services";
import Showcase from "@/features/landing/showcase";
import Signing from "@/features/landing/signing";
import Surfaces from "@/features/landing/surfaces";
import Technology from "@/features/landing/technology";
import Trust from "@/features/landing/trust";
import { type LandingSection } from "@/shared/landing";
import { DEFAULT_LANDING_MEDIA } from "@/features/landing/landing-media";
import { landingMediaFromEnv } from "@/features/landing/landing-media-env";
import { servicesFromEnv } from "@/features/landing/services-data";

/**
 * Every section, by name.
 *
 * A `Record` over the union rather than a lookup that might miss: adding a
 * section to `LANDING_SECTIONS` without giving it a component fails the
 * typecheck here, which is the whole check this pairing needs.
 *
 * A function of `signIn`, because a deployment that hands sign-in to
 * somebody else must not open a sign-in card that answers 403, and one whose
 * card is the username and password draws those fields in it.
 *
 * The pictures are read here, on the server, for the reason the service
 * addresses are: `process.env` in the browser holds only what the build
 * inlined, and the media file is the deployment's (src/features/landing/landing-media-env.ts).
 *
 * It lives here rather than beside the home page because it is read twice: the
 * home page renders the sections nobody links to, and app/[section] renders the
 * one a menu item names.
 */
export function sectionNodes(
  sections: LandingSection[],
  signIn: SignInShape,
  // true when one section is rendered as a page of its own (SectionScreen):
  // there is no hero above it, so its title becomes the page's h1.
  standalone = false,
  // Whether the request carried a session cookie; without one the hero does
  // not ask /auth/me only to be told 401.
  signedIn = true,
): Record<LandingSection, ReactNode> {
  const media = landingMediaFromEnv();
  return {
    hero: (
      <Hero
        localSignIn={signIn.local}
        usernameLogin={signIn.usernameLogin}
        signedIn={signedIn}
        // The platform's own picture gives way to the drawn workspace; a
        // deployment's own picture (LANDING_MEDIA_FILE) still wins.
        image={media.hero === DEFAULT_LANDING_MEDIA.hero ? null : media.hero}
        developers={sections.includes("developers")}
      />
    ),
    architecture: <Architecture standalone={standalone} />,
    applications: <Applications />,
    // Хаягуудыг энд уншина: энэ функц сервер дээр ажилладаг бөгөөд браузерын
    // `process.env` нь зөвхөн build-д шигтгэсэн зүйлийг агуулдаг.
    services: <Services services={servicesFromEnv()} />,
    platform: <PlatformDepth standalone={standalone} />,
    trust: <Trust standalone={standalone} />,
    technology: <Technology />,
    capabilities: <Capabilities images={media.features} />,
    showcase: <Showcase images={media.showcase} />,
    audiences: <Audiences />,
    identity: <Identity />,
    isolation: <Isolation />,
    security: <Security />,
    core: <Core />,
    signing: <Signing />,
    surfaces: <Surfaces />,
    operator: <Operator />,
    reliability: <Reliability />,
    developers: <Developers />,
    proof: <Proof />,
    faq: <Faq />,
    cta: <CallToAction signedIn={signedIn && !standalone} />,
  };
}
