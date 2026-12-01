"use client";

/**
 * Getting started: what a fresh deployment needs before its public site opens,
 * and the switch that opens it (settings.Launched). The setup wizard closes the
 * site and the console sends its operator here until it is open.
 *
 * The list is the server's (GET /launch, backend/internal/console/launch):
 * the same answer the settings screen asks before it lets the site open, so
 * this page cannot say "ready" while the switch refuses. Each step links to the
 * screen that does it; only the launch switch writes here.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CircleCheck, CircleDashed, CircleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { useAction } from "@/portals/admin/console/action";
import { useReloadConsoleLaunch } from "@/portals/admin/console/console";
import { cp, type LaunchItem, type LaunchState } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

const LAUNCHED = "platform.launched";

// Where each step is done. The system step has nowhere in the console to go:
// its values are the deployment's environment.
const LINKS: Record<LaunchItem["id"], { href: string; label: "cp.start.open_config" | "cp.start.open_tenants" } | undefined> = {
  system: undefined,
  signin: { href: "/cp/config", label: "cp.start.open_config" },
  organisation: { href: "/cp/tenants", label: "cp.start.open_tenants" },
  ai: { href: "/cp/config", label: "cp.start.open_config" },
  core_register: { href: "/cp/config", label: "cp.start.open_config" },
};

export default function GettingStarted() {
  const { t } = useI18n();
  const action = useAction();
  const reloadLaunch = useReloadConsoleLaunch();
  const [state, setState] = useState<LaunchState | null>(null);
  const [failure, setFailure] = useState("");

  const load = useCallback(async () => {
    try {
      setState(await cp.launch());
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  function setLaunched(open: boolean) {
    action.run({
      title: t(open ? "cp.start.launch" : "cp.start.close"),
      detail: t(open ? "cp.start.launch_detail" : "cp.start.close_detail"),
      danger: !open,
      perform: () => cp.setSetting(LAUNCHED, String(open)),
      onDone: () => {
        void load();
        void reloadLaunch();
      },
    });
  }

  const required = state?.items.filter((item) => item.required) ?? [];
  const recommended = state?.items.filter((item) => !item.required) ?? [];
  const left = required.filter((item) => !item.done).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t("cp.section.start")}</h1>
        <p className="mt-1 text-sm text-muted">{t("cp.start.lede")}</p>
      </div>

      {failure && (
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {failure}
        </p>
      )}

      {!state ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="m-0 text-sm font-semibold text-muted">
              {t("cp.start.required", { done: String(required.length - left), total: String(required.length) })}
            </h2>
            <Card padding="none" className="overflow-hidden">
              <ol className="m-0 list-none divide-y divide-line p-0">
                {required.map((item, index) => (
                  <Step key={item.id} item={item} n={index + 1} />
                ))}
              </ol>
            </Card>
          </section>

          <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="m-0 text-base font-semibold text-foreground">{t("cp.start.site")}</h2>
                <Badge tone={state.launched ? "success" : "warning"}>
                  {t(state.launched ? "cp.start.site_open" : "cp.start.site_closed")}
                </Badge>
              </div>
              <p className="m-0 mt-1 text-sm text-muted">
                {state.launched
                  ? t("cp.start.site_open_body")
                  : state.ready
                    ? t("cp.start.site_closed_body")
                    : t("cp.start.site_needs_steps", { n: String(left) })}
              </p>
            </div>
            {state.launched ? (
              <Button variant="outline" onClick={() => setLaunched(false)}>
                {t("cp.start.close")}
              </Button>
            ) : (
              <Button onClick={() => setLaunched(true)} disabled={!state.ready}>
                {t("cp.start.launch")}
              </Button>
            )}
          </Card>

          {recommended.length > 0 && (
            <section className="space-y-2">
              <h2 className="m-0 text-sm font-semibold text-muted">{t("cp.start.recommended")}</h2>
              <Card padding="none" className="overflow-hidden">
                <ul className="m-0 list-none divide-y divide-line p-0">
                  {recommended.map((item) => (
                    <Step key={item.id} item={item} />
                  ))}
                </ul>
              </Card>
            </section>
          )}
        </>
      )}
      {action.dialog}
    </div>
  );
}

function Step({ item, n }: { item: LaunchItem; n?: number }) {
  const { t } = useI18n();
  const link = item.done ? undefined : LINKS[item.id];
  const key = `cp.start.${item.id}` as Parameters<typeof t>[0];
  const body = item.done
    ? t(`cp.start.${item.id}_done` as Parameters<typeof t>[0])
    : t(`cp.start.${item.id}_${item.detail || "todo"}` as Parameters<typeof t>[0]);
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      {item.done ? (
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
      ) : item.required ? (
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
      ) : (
        <CircleDashed className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-semibold text-foreground">
            {n ? `${n}. ` : ""}
            {t(key)}
          </span>
          <span className="text-sm text-muted">{t(item.done ? "cp.start.done" : "cp.start.todo")}</span>
        </div>
        <p className="m-0 break-words text-sm text-muted">{body}</p>
        {link && (
          <Link href={link.href} className="mt-1 inline-block text-sm font-medium text-accent hover:underline">
            {t(link.label)}
          </Link>
        )}
      </div>
    </li>
  );
}
