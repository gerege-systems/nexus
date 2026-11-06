"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import "@/shared/i18n/apps/esign";
import type { TranslationKey } from "@/shared/i18n";
import { TabLinks, type TabLink } from "@/shared/tab-links";

// The esign dictionary registers at runtime, so its keys are outside TranslationKey.
const k = (key: string) => key as TranslationKey;

// The signing rail's screens (backend internal/workspace/signing), each a route of its own.
const TABS: TabLink[] = [
  { href: "/signing", label: k("esign.view.title"), exact: true },
  { href: "/signing/batch", label: k("esign.view.batch_title") },
  { href: "/signing/logs", label: k("esign.view.logs_title") },
  { href: "/signing/rails", label: k("esign.view.policies_title") },
  { href: "/signing/placement", label: k("esign.view.placement_title") },
  { href: "/signing/hsm", label: k("esign.view.hsm_title") },
];

/** «Гарын үсэг»: the organisation's own signing rail, a platform capability rather than an app. */
export default function SigningLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full flex-col gap-4">
      <div className="overflow-x-auto">
        <TabLinks label={k("esign.view.title")} tabs={TABS} />
      </div>
      {children}
    </div>
  );
}
