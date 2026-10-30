"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { ReactNode } from "react";
import { Alert, Button, cn } from "@gerege-systems/ui";
import { BookOpen, FlaskConical, Radio } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import { apiBase } from "@/shared/api/base";
import type { DevApp, Environment } from "@/features/miniapp/api/miniapp";
import { CopyButton } from "../parts";

/*
 * What the key, endpoint and sandbox tabs share (docs/developer-platform.md
 * §4.0): a Test / Live switch at the head of the screen, the yellow band that
 * says no money moves in test, a block of code with a copy button, and the
 * way to the deployment's own docs when it has some.
 */

/**
 * The environment a screen shows. Test until the app is approved — before
 * that a live credential answers nothing — and live after.
 */
export const defaultEnvironment = (app: Pick<DevApp, "review_status">): Environment => (app.review_status === "approved" ? "live" : "test");

/** Test / Live, as two pressed-or-not buttons: a choice of view, not a form field. */
export function EnvSwitch({ value, onChange }: { value: Environment; onChange: (env: Environment) => void }) {
  const { t } = useI18n();
  return (
    <div className="inline-flex gap-1 rounded-lg bg-background-muted p-1" role="group" aria-label={t("miniapp.env.switch")}>
      {(["test", "live"] as const).map((env) => (
        <Button
          key={env}
          type="button"
          size="sm"
          variant={value === env ? "secondary" : "ghost"}
          aria-pressed={value === env}
          leadingIcon={env === "live" ? <Radio aria-hidden /> : <FlaskConical aria-hidden />}
          onClick={() => onChange(env)}
        >
          {t(`miniapp.environment.${env}`)}
        </Button>
      ))}
    </div>
  );
}

/** «Test горим — мөнгө хөдлөхгүй»: said on every test view, so a developer never mistakes one for the other. */
export function TestModeBanner({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <Alert variant="warning" className={className} title={t("miniapp.env.test_banner_title")}>
      {t("miniapp.env.test_banner_body")}
    </Alert>
  );
}

/** A block of code or config the developer copies whole. */
export function CodeBlock({ label, code, copyLabel }: { label: string; code: string; copyLabel: string }) {
  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-foreground">{label}</h3>
        <CopyButton value={code} label={copyLabel} />
      </div>
      <pre
        className="overflow-x-auto rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs leading-5 text-foreground"
        tabIndex={0}
      >
        {code}
      </pre>
    </section>
  );
}

/** A link to the deployment's own developer docs, or nothing when it has none (Brand.docsUrl). */
export function DocsLink({ children, className }: { children: ReactNode; className?: string }) {
  const { docsUrl } = useBrand();
  if (!docsUrl) return null;
  return (
    <a
      href={docsUrl}
      target="_blank"
      rel="noreferrer"
      className={cn("inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline", className)}
    >
      <BookOpen className="size-4" aria-hidden />
      {children}
    </a>
  );
}

/**
 * The origin a developer's server calls: the API's when the build names an
 * absolute one, else this page's — the console and the API share it.
 */
export function apiOrigin(): string {
  if (typeof window === "undefined") return "";
  try {
    return new URL(apiBase(), window.location.origin).origin;
  } catch {
    return window.location.origin;
  }
}
