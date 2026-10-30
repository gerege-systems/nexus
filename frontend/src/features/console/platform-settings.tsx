"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's Тохиргоо › Платформ: every part of how the platform behaves on
// one page, in sections, where they were five tabs and the assistant a sixth.
// The old addresses (/cp/config/signin…, /cp/assistant) land on their section
// (next.config.ts).

import Assistant from "./assistant-settings";
import ConfigSection, { type ConfigSectionId } from "./config-section";
import { useI18n, type TranslationKey } from "@/shared/i18n";

const SECTIONS: (ConfigSectionId | "assistant")[] = ["general", "signin", "ai", "assistant", "monitoring", "integrations"];

export function PlatformSettings() {
  const { t } = useI18n();
  // The console dictionary (shared/i18n/addons/cp) is registered with the console, not typed with the core.
  const label = (id: string) => t((id === "assistant" ? "cp.section.assistant" : `cp.config.${id}`) as TranslationKey);
  return (
    <div className="space-y-10">
      <nav aria-label={t("cp.config.platform" as TranslationKey)} className="flex flex-wrap gap-1.5">
        {SECTIONS.map((id) => (
          <a
            key={id}
            href={`#${id}`}
            className="motion-press inline-flex h-8 items-center rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-muted hover:text-foreground"
          >
            {label(id)}
          </a>
        ))}
      </nav>
      {SECTIONS.map((id, index) =>
        id === "assistant" ? (
          <section key={id} id="assistant" className="scroll-mt-6 border-t border-line pt-8">
            <Assistant />
          </section>
        ) : (
          <div key={id} className={index > 0 ? "border-t border-line pt-8" : undefined}>
            <ConfigSection section={id} embedded={index > 0} />
          </div>
        ),
      )}
    </div>
  );
}
