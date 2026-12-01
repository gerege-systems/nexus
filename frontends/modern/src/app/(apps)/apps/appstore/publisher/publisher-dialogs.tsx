"use client";

// Publisher studio's dialogs: the publishing profile, an app's listing, and a version sent for review.

import { useId, useState } from "react";
import { Send } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, type Publisher, type PublisherAppDraft, type StoreApp } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { Choice } from "../shared";

export function ProfileDialog({
  publisher,
  onCancel,
  onSaved,
}: {
  publisher: Publisher | null;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useI18n();
  const id = useId();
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
          <Field>
            <FieldLabel htmlFor={`${id}-name`}>{`${t("base.field.name")} *`}</FieldLabel>
            <Input
              id={`${id}-name`}
              value={draft.name}
              required
              maxLength={120}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-slug`}>{`${t("appstore.publisher.handle")} *`}</FieldLabel>
            <Input
              id={`${id}-slug`}
              value={draft.slug}
              required
              pattern="[a-z0-9-]+"
              maxLength={48}
              className="font-mono"
              placeholder="gerege"
              onChange={(e) => setDraft({ ...draft, slug: e.target.value.toLowerCase() })}
            />
            <FieldDescription>{t("appstore.publisher.handle_note")}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-contact`}>{t("appstore.publisher.contact")}</FieldLabel>
            <Input
              id={`${id}-contact`}
              type="email"
              value={draft.contact_email}
              onChange={(e) => setDraft({ ...draft, contact_email: e.target.value })}
            />
          </Field>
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

export function AppDialog({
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
  const id = useId();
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
          <Field>
            <FieldLabel htmlFor={`${id}-name`}>{`${t("base.field.name")} *`}</FieldLabel>
            <Input id={`${id}-name`} value={draft.name} required maxLength={120} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor={`${id}-app-id`}>{`${t("appstore.publisher.app_id")} *`}</FieldLabel>
              <Input
                id={`${id}-app-id`}
                value={draft.id}
                required
                disabled={existing}
                className="font-mono"
                placeholder="mn.company.app"
                onChange={(e) => set("id", e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-slug`}>Slug *</FieldLabel>
              <Input
                id={`${id}-slug`}
                value={draft.slug}
                required
                pattern="[a-z0-9-]+"
                className="font-mono"
                onChange={(e) => set("slug", e.target.value.toLowerCase())}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor={`${id}-category`}>{t("appstore.publisher.category")}</FieldLabel>
              <Input id={`${id}-category`} value={draft.category} onChange={(e) => set("category", e.target.value)} />
            </Field>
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
          <Field>
            <FieldLabel htmlFor={`${id}-icon`}>{t("appstore.publisher.icon_url")}</FieldLabel>
            <Input id={`${id}-icon`} type="url" value={draft.icon_url} onChange={(e) => set("icon_url", e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-description`}>{t("appstore.publisher.description")}</FieldLabel>
            <Textarea id={`${id}-description`} rows={3} value={draft.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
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

export function SubmitDialog({
  app,
  onCancel,
  onSubmitted,
}: {
  app: StoreApp;
  onCancel: () => void;
  onSubmitted: (version: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const id = useId();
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
            <Field>
              <FieldLabel htmlFor={`${id}-file`}>{t("appstore.publisher.manifest_file")}</FieldLabel>
              <Input
                id={`${id}-file`}
                type="file"
                accept="application/json,.json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) setManifest(await file.text());
                }}
              />
            </Field>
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
          <Field>
            <FieldLabel htmlFor={`${id}-manifest`}>Manifest</FieldLabel>
            <Textarea
              id={`${id}-manifest`}
              rows={12}
              spellCheck={false}
              value={manifest}
              required
              className="[&_textarea]:font-mono [&_textarea]:text-xs"
              placeholder={`{\n  "id": "${app.id}",\n  "version": "1.0.0",\n  "platform": ">=1.0.0"\n}`}
              onChange={(e) => setManifest(e.target.value)}
            />
          </Field>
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
