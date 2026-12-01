"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useEffect, useState } from "react";
import { ChevronUp } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useI18n } from "@/shared/i18n";
import { coreApi as api } from "@/shared/api/client";

/** The platform's /health, as the sidebars' feet read it: its version and whether it answers. */
export function useSystemHealth() {
  const [health, setHealth] = useState<{ version?: string; ok: boolean } | null>(null);
  useEffect(() => {
    void api.platformHealth?.().then((j) => {
      if (j) setHealth({ version: j.platform_version || j.version, ok: j.status === "ok" });
    });
  }, []);
  return health;
}

/**
 * The console's sidebar foot: which platform this is and which version it
 * runs, and, opened, whether it is answering and which server this is. Read
 * from the API's /health; where that is not reachable from the browser the
 * line simply names the platform. A workspace's foot only names what is open
 * (shell/layout SystemFooter).
 */
export function SystemStatus({
  name,
  className = "-mx-3 mt-auto border-t border-line bg-background-subtle px-3 pt-2.5 pb-3",
}: {
  name: string;
  className?: string;
}) {
  const { t } = useI18n();
  const health = useSystemHealth();
  const host = typeof window === "undefined" ? "" : window.location.host;
  return (
    <div className={className}>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-9 w-full items-center gap-2 rounded-[10px] px-2 text-xs text-subtle outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-background-muted"
          >
            <i
              aria-hidden
              className={cn("size-[7px] rounded-full", health && !health.ok ? "bg-warning-solid" : "tone-teal bg-[var(--tone-fg)]")}
            />
            {/* This product's own version (host.Options.Version); the core's is the operator console's (/cp/ops/updates). */}
            <span className="truncate font-mono text-[11px] font-semibold">
              {name}
              {health?.version ? ` v${health.version}` : ""}
            </span>
            <ChevronUp className="ms-auto size-4 shrink-0" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="start"
          sideOffset={8}
          aria-label={t("web.label.system")}
          className="w-[248px] rounded-2xl border-line p-2.5 shadow-xl"
        >
          <dl className="m-0 flex flex-col text-xs">
            {(
              [
                [
                  t("web.label.system_status"),
                  <span key="s" className="flex items-center gap-1.5">
                    <i
                      aria-hidden
                      className={cn("size-[7px] rounded-full", health && !health.ok ? "bg-warning-solid" : "tone-teal bg-[var(--tone-fg)]")}
                    />
                    {health && !health.ok ? t("web.label.system_degraded") : t("web.label.system_ok")}
                  </span>,
                ],
                [
                  t("web.label.system_version"),
                  health?.version ? (
                    <span key="v" className="rounded-[6px] bg-background-muted px-1.5 py-0.5 font-mono text-[11px] font-bold">
                      v{health.version}
                    </span>
                  ) : (
                    "—"
                  ),
                ],
                [t("web.label.system_server"), host],
              ] as [string, React.ReactNode][]
            ).map(([label, value], i) => (
              <div
                key={label}
                className={cn("flex items-center justify-between gap-2 px-1 py-[7px]", i > 0 && "border-t border-background-muted")}
              >
                <dt className="font-semibold text-subtle">{label}</dt>
                <dd className="m-0 truncate text-end font-semibold text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </PopoverContent>
      </Popover>
    </div>
  );
}
