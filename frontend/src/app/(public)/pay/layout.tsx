/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { BrandAccent } from "@/shared/brand-accent";

/**
 * /pay/<token> and /pay/t/<code> — public, without the shell's chrome
 * (src/shell/public-routes.ts). BrandAccent draws them in the deployment's colour.
 *
 * The pages' words are registered by src/features/pay/pay-link.tsx, not here:
 * this layout is a server component, and a dictionary registered on the server
 * never reaches the browser's registry — every word rendered as its key
 * (`pay.state.waiting`) until 2026-10-29. tests/i18n-registered-on-the-client
 * holds every registration to a client module.
 */
export default function PayLayout({ children }: { children: React.ReactNode }) {
  return <BrandAccent>{children}</BrandAccent>;
}
