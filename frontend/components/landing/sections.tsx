import type { SignInShape } from "@/lib/signIn";
import { type ReactNode } from "react";

import Applications from "@/components/landing/Applications";
import Architecture from "@/components/landing/Architecture";
import Audiences from "@/components/landing/Audiences";
import CallToAction from "@/components/landing/CallToAction";
import Capabilities from "@/components/landing/Capabilities";
import Core from "@/components/landing/Core";
import Developers from "@/components/landing/Developers";
import Faq from "@/components/landing/Faq";
import Hero from "@/components/landing/Hero";
import Identity from "@/components/landing/Identity";
import Isolation from "@/components/landing/Isolation";
import Operator from "@/components/landing/Operator";
import PlatformDepth from "@/components/landing/PlatformDepth";
import Proof from "@/components/landing/Proof";
import Reliability from "@/components/landing/Reliability";
import Security from "@/components/landing/Security";
import Services from "@/components/landing/Services";
import Showcase from "@/components/landing/Showcase";
import Signing from "@/components/landing/Signing";
import Surfaces from "@/components/landing/Surfaces";
import Technology from "@/components/landing/Technology";
import Trust from "@/components/landing/Trust";
import { type LandingSection } from "@/shared/landing";
import { DEFAULT_LANDING_MEDIA } from "@/lib/landingMedia";
import { landingMediaFromEnv } from "@/lib/landingMediaEnv";
import { servicesFromEnv } from "@/lib/services";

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
 * inlined, and the media file is the deployment's (lib/landingMediaEnv.ts).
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
