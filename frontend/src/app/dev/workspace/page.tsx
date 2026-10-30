"use client";

import { useEffect, useState } from "react";
import { Building2, Check, FlaskConical } from "lucide-react";

import { Alert, Badge, Button, Card, CardHeader, Skeleton } from "@gerege-systems/ui";
import { PageHeader } from "@/shell/page-header";
import { api } from "@/shell/api";
import type { MySandbox } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

type Tenants = Awaited<ReturnType<typeof api.getTenants>>;

/**
 * Which organisation the developer site works in. Clients, keys and mini apps
 * belong to an organisation, and this site acts in the session's current one —
 * so this is where a developer moves between theirs, or opens the sandbox
 * (backend/internal/workspace/person/sandbox.go) when they have no legal entity yet.
 */
export default function DeveloperWorkspacePage() {
  const { t } = useI18n();
  const [tenants, setTenants] = useState<Tenants | null>(null);
  const [sandbox, setSandbox] = useState<MySandbox | null | undefined>(undefined);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getTenants()
      .then(setTenants)
      .catch((e: Error) => setError(describeError(e, t)));
    // 404 `no_sandbox` until one is opened.
    api.mySandbox().then(setSandbox, () => setSandbox(null));
  }, [t]);

  // A new organisation means new screens: reload so every one reads it.
  async function switchTo(id: string) {
    setBusy(id);
    setError("");
    try {
      await api.switchTenant(id);
      // A full load, not a push: the session changed under every screen.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/dev");
    } catch (e) {
      setError(describeError(e, t));
      setBusy("");
    }
  }

  async function openSandbox() {
    setBusy("sandbox");
    setError("");
    try {
      const opened = sandbox ?? (await api.openSandbox());
      await switchTo(opened.workspace_id);
    } catch (e) {
      setError(describeError(e, t));
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Building2 className="w-5 h-5" />}
        title={t("developer.workspace.title")}
        subtitle={t("developer.workspace.lead")}
      />
      {error && (
        <Alert variant="danger" live>
          {error}
        </Alert>
      )}

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="border-b border-border px-4 py-3">
          <h2 className="text-base leading-tight font-semibold text-foreground">{t("developer.workspace.organisations")}</h2>
        </CardHeader>
        {tenants === null ? (
          <div className="p-4">
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {tenants.tenants.map((tenant) => {
              const current = tenant.id === tenants.current;
              return (
                <li key={tenant.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                    {tenant.sandbox ? <FlaskConical className="size-4" aria-hidden /> : <Building2 className="size-4" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="flex items-center gap-1.5 text-sm text-foreground">
                      <span className="truncate">{tenant.name}</span>
                      {tenant.sandbox && <Badge tone="warning">{t("developer.workspace.sandbox")}</Badge>}
                    </b>
                    <code className="text-xs text-muted">{tenant.slug}</code>
                  </span>
                  {current ? (
                    <Badge tone="success">
                      <Check className="size-3.5" aria-hidden /> {t("developer.workspace.current")}
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      loading={busy === tenant.id}
                      disabled={!!busy}
                      onClick={() => void switchTo(tenant.id)}
                    >
                      {t("developer.workspace.switch")}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {sandbox === null && (
        <Card padding="none" className="p-4">
          <div className="flex flex-wrap items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-warning-soft text-warning">
              <FlaskConical className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-semibold text-foreground">{t("me.view.sandbox_title")}</p>
              <p className="text-xs leading-relaxed text-muted">{t("me.view.sandbox_subtitle")}</p>
            </div>
            <Button
              size="sm"
              leadingIcon={<FlaskConical />}
              loading={busy === "sandbox"}
              disabled={!!busy}
              onClick={() => void openSandbox()}
            >
              {t("me.action.found_sandbox")}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
