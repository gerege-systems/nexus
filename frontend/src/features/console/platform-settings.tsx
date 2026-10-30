"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's Тохиргоо › Платформ: every part of how the platform behaves on
// one page, in sections, where they were five tabs and the assistant a sixth.
// The chips filter it: «Бүгд» shows every section, a chip its own. The old
// addresses (/cp/config/signin…, /cp/assistant) arrive as /cp/config#<section>
// (next.config.ts) and open filtered to it.

import { useEffect, useState } from "react";

import { cn } from "@gerege-systems/ui";
import Assistant from "./assistant-settings";
import ConfigSection, { type ConfigSectionId } from "./config-section";
import { useI18n, type TranslationKey } from "@/shared/i18n";

type Section = ConfigSectionId | "assistant";
const SECTIONS: Section[] = ["general", "signin", "ai", "assistant", "monitoring", "integrations"];

export function PlatformSettings() {
  const { t } = useI18n();
  const [shown, setShown] = useState<Section | "all">("all");
  useEffect(() => {
    const asked = window.location.hash.slice(1) as Section;
    if (SECTIONS.includes(asked)) setShown(asked);
  }, []);
  // The console dictionary (shared/i18n/addons/cp) is registered with the console, not typed with the core.
  const k = (key: string) => t(key as TranslationKey);
  const label = (id: Section | "all") =>
    k(id === "all" ? "cp.apps.filter.all" : id === "assistant" ? "cp.section.assistant" : `cp.config.${id}`);
  const visible = shown === "all" ? SECTIONS : [shown];
  return (
    <div className="space-y-10">
      <div role="group" aria-label={k("cp.config.platform")} className="flex flex-wrap gap-1.5">
        {(["all", ...SECTIONS] as const).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={shown === id}
            onClick={() => setShown(id)}
            className={cn(
              "motion-press inline-flex h-8 items-center rounded-full border px-3.5 text-sm font-semibold",
              shown === id
                ? "border-accent-border bg-accent-soft text-accent-subtle-foreground"
                : "border-line bg-surface text-muted hover:text-foreground",
            )}
          >
            {label(id)}
          </button>
        ))}
      </div>
      {visible.map((id, index) =>
        id === "assistant" ? (
          <section key={id} id="assistant" className={cn("scroll-mt-6", index > 0 && "border-t border-line pt-8")}>
            <Assistant />
          </section>
        ) : (
          <div key={id} className={index > 0 ? "border-t border-line pt-8" : undefined}>
            {/* The first shown says the deployment's warnings and a failed read, once. */}
            <ConfigSection section={id} embedded={index > 0} />
          </div>
        ),
      )}
    </div>
  );
}
