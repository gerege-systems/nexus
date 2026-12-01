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
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type Publisher, type PublisherAppDraft, type StoreApp, type StoreVersion } from "@/shell/api";
import { describeError, errorStatus } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { ReadOnlyNote, useAccess } from "@/shell/permissions";
import { PageHeader } from "@/shell/page-header";
import { AppDialog, ProfileDialog, SubmitDialog } from "./publisher-dialogs";
import { LoadFailed, loadFailure, Loading, StatusBadge, type LoadFailure } from "../shared";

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
