"use client";

/**
 * App registry — what the store signs and serves, and the platforms it
 * recognises with the private apps each may be offered.
 *
 * Operating it is the store's organisation's alone (modules/appstore in
 * appstore-gerege-nexus). The catalogue itself is public: /registry/apps.
 */

import { useId, useState } from "react";
import { useResource } from "@/shared/hooks/use-resource";
import { Boxes, Plus, RefreshCw, Server, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type RegistryApp, type RegistryPlatform } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { ReadOnlyNote, useAccess } from "@/shell/permissions";
import { PageHeader } from "@/shell/page-header";
import { CopyButton, useCopy } from "../../sso-clients/shared";
import { LoadFailed, loadFailure, Loading, type LoadFailure } from "../shared";

type State = { revision: number; key_id: string; public_key: string };

export default function RegistryPage() {
  const { t } = useI18n();
  const { copied, copy } = useCopy();
  const { allowed: canManage } = useAccess("registry.manage");
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [token, setToken] = useState("");
  const [registering, setRegistering] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);

  const {
    data,
    loading,
    reload: load,
  } = useResource<{ state: State | null; apps: RegistryApp[]; platforms: RegistryPlatform[] }>(
    async () => {
      setFailure(null);
      const [s, a, p] = await Promise.all([
        api.getRegistryState(),
        api.getRegistryApps().catch(() => [] as RegistryApp[]),
        api.getRegistryPlatforms(),
      ]);
      return { state: s, apps: a || [], platforms: p || [] };
    },
    { initial: { state: null, apps: [], platforms: [] }, onError: (err) => setFailure(loadFailure(err, t)) },
  );
  const { state, apps, platforms } = data;

  async function act(fn: () => Promise<unknown>) {
    setError("");
    try {
      await fn();
      await load();
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    }
  }

  async function rebuild() {
    setRebuilding(true);
    setError("");
    try {
      const r = await api.rebuildCatalogue();
      setNotice(t("appstore.registry.rebuilt", { n: r.discarded }));
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    } finally {
      setRebuilding(false);
    }
  }

  const catalogueURL = typeof window === "undefined" ? "/api/v1/registry/catalog" : `${window.location.origin}/api/v1/registry/catalog`;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Boxes className="w-5 h-5" />}
        title={t("appstore.registry.title")}
        subtitle={t("appstore.registry.subtitle")}
        actions={
          canManage &&
          state && (
            <Button variant="secondary" leadingIcon={<RefreshCw />} loading={rebuilding} onClick={() => void rebuild()}>
              {t("appstore.registry.rebuild")}
            </Button>
          )
        }
      />
      {!canManage && !failure && <ReadOnlyNote permission="registry.manage" />}
      {error && (
        <Alert variant="danger" live>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" live>
          {notice}
        </Alert>
      )}
      {token && (
        <Alert variant="warning" live>
          <div className="space-y-2">
            <p>{t("appstore.registry.token_once")}</p>
            <div className="flex items-center gap-2">
              <code className="break-all text-xs">{token}</code>
              <CopyButton value={token} id="token" copied={copied} onCopy={copy} />
            </div>
          </div>
        </Alert>
      )}

      {loading ? (
        <Loading />
      ) : failure ? (
        <LoadFailed failure={failure} onRetry={() => void load()} />
      ) : (
        <>
          {state && (
            <Card padding="none" className="p-4 space-y-2 text-sm">
              <p className="font-semibold text-foreground">{t("appstore.registry.revision", { n: state.revision })}</p>
              <p>
                <span className="text-muted">{t("appstore.registry.key")}: </span>
                <code>{state.key_id}</code>
              </p>
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-muted">{t("appstore.registry.public_key")}:</span>
                <code className="break-all">{state.public_key}</code>
                <CopyButton value={state.public_key} id="public_key" copied={copied} onCopy={copy} />
              </p>
              <p>
                <span className="text-muted">{t("appstore.registry.catalogue_url")}: </span>
                <code className="break-all">{catalogueURL}</code>
              </p>
            </Card>
          )}

          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            {t("appstore.registry.catalogue", { n: apps.length })}
          </h2>
          {apps.length === 0 ? (
            <EmptyState icon={<Boxes className="w-9 h-9 mx-auto" />} title={t("appstore.registry.no_apps")} />
          ) : (
            <Card padding="none">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("appstore.registry.col_app")}</TableHead>
                    <TableHead>{t("appstore.field.version")}</TableHead>
                    <TableHead>{t("appstore.registry.col_publisher")}</TableHead>
                    <TableHead>{t("appstore.publisher.category")}</TableHead>
                    <TableHead>{t("appstore.registry.col_updated")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {apps.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <div className="font-medium">{a.name}</div>
                        <div className="font-mono text-xs text-muted">{a.id}</div>
                      </TableCell>
                      <TableCell>{a.latest_version ? `v${a.latest_version}` : "—"}</TableCell>
                      <TableCell>{a.publisher || "—"}</TableCell>
                      <TableCell>{a.category || "—"}</TableCell>
                      <TableCell>{formatMoment(a.updated_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{t("appstore.registry.platforms")}</h2>
            {canManage && (
              <Button size="sm" leadingIcon={<Plus />} onClick={() => setRegistering(true)}>
                {t("appstore.registry.register")}
              </Button>
            )}
          </div>
          {platforms.length === 0 ? (
            <EmptyState icon={<Server className="w-9 h-9 mx-auto" />} title={t("appstore.registry.no_platforms")} />
          ) : (
            <div className="space-y-3">
              {platforms.map((p) => (
                <PlatformCard key={p.id} platform={p} canManage={canManage} act={act} />
              ))}
            </div>
          )}
        </>
      )}

      {registering && (
        <RegisterDialog
          onCancel={() => setRegistering(false)}
          onRegistered={async (issued) => {
            setRegistering(false);
            setToken(issued);
            await load();
          }}
        />
      )}
    </div>
  );
}

function PlatformCard({
  platform: p,
  canManage,
  act,
}: {
  platform: RegistryPlatform;
  canManage: boolean;
  act: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const { t } = useI18n();
  const [grant, setGrant] = useState("");
  const enabled = !p.disabled_at;

  return (
    <Card padding="none" className="p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="font-semibold text-foreground flex flex-wrap items-center gap-2">
            {p.name}
            {p.origin && <span className="font-mono text-xs text-muted">{p.origin}</span>}
            <Badge tone={enabled ? "success" : "neutral"}>
              {enabled ? t("appstore.registry.enabled") : t("appstore.registry.disabled")}
            </Badge>
          </h3>
          <p className="text-xs text-muted">
            {t("appstore.registry.platform_seen", {
              created: formatMoment(p.created_at),
              seen: p.last_seen_at ? formatMoment(p.last_seen_at) : "—",
            })}
            {p.note ? ` · ${p.note}` : ""}
          </p>
        </div>
        {canManage && (
          <Button variant="ghost" size="sm" onClick={() => void act(() => api.setRegistryPlatformEnabled(p.id, !enabled))}>
            {enabled ? t("appstore.registry.disable") : t("appstore.registry.enable")}
          </Button>
        )}
      </div>
      {(p.granted_apps || []).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {(p.granted_apps || []).map((id) => (
            <Badge key={id} tone="info" className="font-mono">
              {id}
              {canManage && (
                <button
                  type="button"
                  className="ms-1"
                  aria-label={t("appstore.registry.revoke", { id })}
                  onClick={() => void act(() => api.revokeRegistryApp(p.id, id))}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}
      {canManage && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (grant.trim()) void act(() => api.grantRegistryApp(p.id, grant.trim())).then(() => setGrant(""));
          }}
        >
          <Input
            aria-label={t("appstore.registry.grant_placeholder")}
            placeholder={t("appstore.registry.grant_placeholder")}
            value={grant}
            className="font-mono"
            onChange={(e) => setGrant(e.target.value)}
          />
          <Button type="submit" variant="secondary" size="sm" disabled={!grant.trim()}>
            {t("appstore.registry.grant")}
          </Button>
        </form>
      )}
    </Card>
  );
}

function RegisterDialog({ onCancel, onRegistered }: { onCancel: () => void; onRegistered: (token: string) => Promise<void> }) {
  const { t } = useI18n();
  const id = useId();
  const [draft, setDraft] = useState({ name: "", origin: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const r = await api.createRegistryPlatform(draft);
      await onRegistered(r.token);
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
    >
      <DialogContent {...keepTypedInput()} aria-describedby={undefined}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle>{t("appstore.registry.register")}</DialogTitle>
          </DialogHeader>
          {error && (
            <Alert variant="danger" live>
              {error}
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor={`${id}-name`}>{`${t("base.field.name")} *`}</FieldLabel>
            <Input id={`${id}-name`} value={draft.name} required onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-origin`}>{t("appstore.registry.origin")}</FieldLabel>
            <Input
              id={`${id}-origin`}
              type="url"
              placeholder="https://contract.mn"
              value={draft.origin}
              className="font-mono"
              onChange={(e) => setDraft({ ...draft, origin: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-note`}>{t("appstore.field.note")}</FieldLabel>
            <Input id={`${id}-note`} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={onCancel}>
              {t("base.action.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("appstore.registry.register")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
