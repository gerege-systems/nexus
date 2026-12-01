"use client";

/**
 * Publisher studio — an organisation's publishing profile, its apps, and the
 * versions it sends for review.
 *
 * It submits and stops. Publishing is the review queue's decision, held by the
 * organisation that runs the store, on purpose.
 */

import { useEffect, useState } from "react";
import { useResource } from "@/shared/hooks/use-resource";
import { Boxes, ChevronDown, ChevronUp, Pencil, Plus, Send, Store, Upload } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api, type Publisher, type PublisherAppDraft, type StoreApp, type StoreVersion } from "@/shell/api";
import { describeError, errorStatus } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { ReadOnlyNote, useAccess } from "@/shell/permissions";
import { PageHeader } from "@/shell/page-header";
import { Choice, LoadFailed, loadFailure, Loading, StatusBadge, type LoadFailure } from "../shared";

const blankApp: PublisherAppDraft = {
  id: "",
  slug: "",
  type: "module",
  name: "",
  description: "",
  icon_url: "",
  category: "General",
  visibility: "public",
};

export default function PublisherStudioPage() {
  const { t } = useI18n();
  const { allowed: canManage } = useAccess("publisher.manage");
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editingApp, setEditingApp] = useState<{ existing: boolean; draft: PublisherAppDraft } | null>(null);
  const [submitting, setSubmitting] = useState<StoreApp | null>(null);

  const {
    data,
    loading,
    reload: load,
  } = useResource<{ publisher: Publisher | null; apps: StoreApp[] }>(
    async () => {
      setFailure(null);
      // A tenant that has never published has no profile, and the server says
      // so with a 404. That is a state to render, not a failure to report.
      let profile: Publisher | null = null;
      try {
        profile = await api.getPublisherProfile();
      } catch (err) {
        if (errorStatus(err) !== 404) throw err;
      }
      return { publisher: profile, apps: profile ? (await api.getPublisherApps()) || [] : [] };
    },
    { initial: { publisher: null, apps: [] }, onError: (err) => setFailure(loadFailure(err, t)) },
  );
  const { publisher, apps } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Upload className="w-5 h-5" />}
        title={t("appstore.publisher.title")}
        subtitle={t("appstore.publisher.subtitle")}
        actions={
          canManage &&
          !loading &&
          !failure && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" leadingIcon={<Store />} onClick={() => setEditingProfile(true)}>
                {publisher ? t("appstore.publisher.edit_profile") : t("appstore.publisher.create_profile")}
              </Button>
              {publisher && (
                <Button leadingIcon={<Plus />} onClick={() => setEditingApp({ existing: false, draft: blankApp })}>
                  {t("appstore.publisher.new_app")}
                </Button>
              )}
            </div>
          )
        }
      />

      {!canManage && !failure && <ReadOnlyNote permission="publisher.manage" />}
      {notice && (
        <Alert variant="success" live>
          {notice}
        </Alert>
      )}

      {loading ? (
        <Loading />
      ) : failure ? (
        <LoadFailed failure={failure} onRetry={() => void load()} />
      ) : !publisher ? (
        <EmptyState
          icon={<Store className="w-9 h-9 mx-auto" />}
          title={t("appstore.publisher.no_profile")}
          action={
            canManage && (
              <Button leadingIcon={<Store />} onClick={() => setEditingProfile(true)}>
                {t("appstore.publisher.create_profile")}
              </Button>
            )
          }
        />
      ) : (
        <>
          <Card padding="none" className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-foreground">{publisher.name}</h3>
                <p className="text-xs font-mono text-muted">
                  {publisher.slug}
                  {publisher.contact_email ? ` · ${publisher.contact_email}` : ""}
                </p>
              </div>
              <Badge tone={publisher.verified ? "success" : "neutral"}>
                {publisher.verified ? t("appstore.verified") : t("appstore.unverified")}
              </Badge>
            </div>
          </Card>

          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{t("appstore.publisher.apps")}</h2>
          {apps.length === 0 ? (
            <EmptyState icon={<Boxes className="w-9 h-9 mx-auto" />} title={t("appstore.publisher.no_apps")} />
          ) : (
            <div className="space-y-3">
              {apps.map((app) => (
                <Card padding="none" key={app.id} className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <h3 className="font-semibold text-foreground flex flex-wrap items-center gap-2">
                        {app.name}
                        <Badge tone="neutral">{t(`appstore.type.${app.type}`)}</Badge>
                        <Badge tone={app.visibility === "private" ? "warning" : "neutral"}>
                          {t(`appstore.visibility.${app.visibility === "private" ? "private" : "public"}`)}
                        </Badge>
                        {app.latest_version && <Badge tone="success">v{app.latest_version}</Badge>}
                      </h3>
                      <p className="text-xs font-mono text-muted break-all">{app.id}</p>
                      {app.description && <p className="text-sm text-muted">{app.description}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        leadingIcon={open === app.slug ? <ChevronUp /> : <ChevronDown />}
                        onClick={() => setOpen(open === app.slug ? null : app.slug)}
                      >
                        {t("appstore.publisher.versions")}
                      </Button>
                      {canManage && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            leadingIcon={<Pencil />}
                            onClick={() => setEditingApp({ existing: true, draft: toDraft(app) })}
                          >
                            {t("base.action.edit")}
                          </Button>
                          <Button variant="secondary" size="sm" leadingIcon={<Send />} onClick={() => setSubmitting(app)}>
                            {t("appstore.publisher.submit_version")}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  {open === app.slug && <Versions slug={app.slug} />}
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {editingProfile && (
        <ProfileDialog
          publisher={publisher}
          onCancel={() => setEditingProfile(false)}
          onSaved={async () => {
            setEditingProfile(false);
            await load();
          }}
        />
      )}
      {editingApp && (
        <AppDialog
          existing={editingApp.existing}
          initial={editingApp.draft}
          onCancel={() => setEditingApp(null)}
          onSaved={async () => {
            setEditingApp(null);
            await load();
          }}
        />
      )}
      {submitting && (
        <SubmitDialog
          app={submitting}
          onCancel={() => setSubmitting(null)}
          onSubmitted={async (version) => {
            setSubmitting(null);
            setNotice(t("appstore.publisher.submitted", { version }));
            setOpen(submitting.slug);
            await load();
          }}
        />
      )}
    </div>
  );
}

function toDraft(app: StoreApp & { icon_url?: string }): PublisherAppDraft {
  return {
    id: app.id,
    slug: app.slug,
    type: app.type,
    name: app.name,
    description: app.description || "",
    icon_url: app.icon_url || "",
    category: app.category || "General",
    visibility: app.visibility === "private" ? "private" : "public",
  };
}

function Versions({ slug }: { slug: string }) {
  const { t } = useI18n();
  const [versions, setVersions] = useState<StoreVersion[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api
      .getPublisherVersions(slug)
      .then((list) => setVersions(list || []))
      .catch((err) => setError(describeError(err, t, t("base.message.error"))));
  }, [slug, t]);

  if (error)
    return (
      <Alert variant="danger" live>
        {error}
      </Alert>
    );
  if (!versions) return <Loading />;
  if (versions.length === 0) return <p className="text-sm text-muted">{t("appstore.publisher.no_versions")}</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("appstore.field.version")}</TableHead>
          <TableHead>{t("appstore.publisher.channel")}</TableHead>
          <TableHead>{t("base.field.status")}</TableHead>
          <TableHead>{t("appstore.field.submitted")}</TableHead>
          <TableHead>{t("appstore.field.note")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {versions.map((v) => (
          <TableRow key={v.id}>
            <TableCell className="font-mono">{v.version}</TableCell>
            <TableCell>{v.channel}</TableCell>
            <TableCell>
              <StatusBadge status={v.status} />
            </TableCell>
            <TableCell>{formatMoment(v.created_at)}</TableCell>
            <TableCell className="text-sm text-muted">{v.review_note || ""}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ProfileDialog({
  publisher,
  onCancel,
  onSaved,
}: {
  publisher: Publisher | null;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState({
    slug: publisher?.slug || "",
    name: publisher?.name || "",
    contact_email: publisher?.contact_email || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await api.savePublisherProfile(draft);
      await onSaved();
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
            <DialogTitle>{t("appstore.publisher.profile")}</DialogTitle>
          </DialogHeader>
          {error && (
            <Alert variant="danger" live>
              {error}
            </Alert>
          )}
          <Input
            label={`${t("base.field.name")} *`}
            value={draft.name}
            required
            maxLength={120}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
          <Input
            label={`${t("appstore.publisher.handle")} *`}
            helperText={t("appstore.publisher.handle_note")}
            value={draft.slug}
            required
            pattern="[a-z0-9-]+"
            maxLength={48}
            className="font-mono"
            placeholder="gerege"
            onChange={(e) => setDraft({ ...draft, slug: e.target.value.toLowerCase() })}
          />
          <Input
            label={t("appstore.publisher.contact")}
            type="email"
            value={draft.contact_email}
            onChange={(e) => setDraft({ ...draft, contact_email: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={onCancel}>
              {t("base.action.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("base.action.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AppDialog({
  existing,
  initial,
  onCancel,
  onSaved,
}: {
  existing: boolean;
  initial: PublisherAppDraft;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof PublisherAppDraft>(key: K, value: PublisherAppDraft[K]) => setDraft({ ...draft, [key]: value });

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await api.savePublisherApp({ ...draft, id: draft.id.trim(), slug: draft.slug.trim(), name: draft.name.trim() });
      await onSaved();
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
      <DialogContent {...keepTypedInput()} className="max-h-[90dvh] overflow-y-auto" aria-describedby={undefined}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle>{existing ? t("appstore.publisher.edit_app") : t("appstore.publisher.new_app")}</DialogTitle>
          </DialogHeader>
          {error && (
            <Alert variant="danger" live>
              {error}
            </Alert>
          )}
          <Input
            label={`${t("base.field.name")} *`}
            value={draft.name}
            required
            maxLength={120}
            onChange={(e) => set("name", e.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={`${t("appstore.publisher.app_id")} *`}
              value={draft.id}
              required
              disabled={existing}
              className="font-mono"
              placeholder="mn.company.app"
              onChange={(e) => set("id", e.target.value)}
            />
            <Input
              label="Slug *"
              value={draft.slug}
              required
              pattern="[a-z0-9-]+"
              className="font-mono"
              onChange={(e) => set("slug", e.target.value.toLowerCase())}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label={t("appstore.publisher.category")} value={draft.category} onChange={(e) => set("category", e.target.value)} />
            <Choice
              label={t("appstore.publisher.type")}
              value={draft.type}
              onChange={(v) => set("type", v)}
              options={[
                { value: "module", label: t("appstore.type.module") },
                { value: "external", label: t("appstore.type.external") },
              ]}
            />
            <Choice
              label={t("appstore.publisher.visibility")}
              value={draft.visibility}
              onChange={(v) => set("visibility", v)}
              options={[
                { value: "public", label: t("appstore.visibility.public") },
                { value: "private", label: t("appstore.visibility.private") },
              ]}
            />
          </div>
          <Input
            label={t("appstore.publisher.icon_url")}
            type="url"
            value={draft.icon_url}
            onChange={(e) => set("icon_url", e.target.value)}
          />
          <Textarea
            label={t("appstore.publisher.description")}
            rows={3}
            value={draft.description}
            onChange={(e) => set("description", e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={onCancel}>
              {t("base.action.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("base.action.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SubmitDialog({
  app,
  onCancel,
  onSubmitted,
}: {
  app: StoreApp;
  onCancel: () => void;
  onSubmitted: (version: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [manifest, setManifest] = useState("");
  const [channel, setChannel] = useState<"stable" | "beta">("stable");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(manifest);
    } catch {
      setError(t("appstore.publisher.manifest_invalid"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await api.submitVersion(app.slug, parsed, channel);
      await onSubmitted(saved.version);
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
      <DialogContent {...keepTypedInput()} className="max-h-[90dvh] overflow-y-auto" aria-describedby={undefined}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle>
              {t("appstore.publisher.submit_version")} — {app.name}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted">{t("appstore.publisher.submit_note")}</p>
          {error && (
            <Alert variant="danger" live>
              {error}
            </Alert>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t("appstore.publisher.manifest_file")}
              type="file"
              accept="application/json,.json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setManifest(await file.text());
              }}
            />
            <Choice
              label={t("appstore.publisher.channel")}
              value={channel}
              onChange={setChannel}
              options={[
                { value: "stable", label: "stable" },
                { value: "beta", label: "beta" },
              ]}
            />
          </div>
          <Textarea
            label="Manifest"
            rows={12}
            spellCheck={false}
            value={manifest}
            required
            className="[&_textarea]:font-mono [&_textarea]:text-xs"
            placeholder={`{\n  "id": "${app.id}",\n  "version": "1.0.0",\n  "platform": ">=1.0.0"\n}`}
            onChange={(e) => setManifest(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={onCancel}>
              {t("base.action.cancel")}
            </Button>
            <Button type="submit" leadingIcon={<Send />} loading={busy} disabled={manifest.trim() === ""}>
              {t("appstore.publisher.submit_version")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
