"use client";

/**
 * SSO clients — OAuth2 / OIDC client management («Миний аппууд»).
 *
 * The client secret is readable exactly once, in the response that mints it,
 * so the create and rotate paths both end in the side panel's one-time secret.
 * Every other view of a client shows no secret at all, because the server has
 * only a digest and could not show one if it wanted to.
 */

import { AppWindow } from "lucide-react";
import { useId, useState } from "react";
import { usePathname } from "next/navigation";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useResource } from "@/shared/hooks/use-resource";
import { api, type OAuth2Client, type OAuth2ClientDraft, type OAuth2Scope } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import { ReadOnlyNote, useAccess } from "@/shell/permissions";
import { formatDay } from "@/shared/datetime";
import {
  AddRow,
  Chips,
  DevPage,
  DevSide,
  KV,
  Label,
  Notice,
  Option,
  PrimaryButton,
  SideAction,
  SideHint,
  SideInfo,
  SideSecret,
  SideTitle,
  Table,
  Tiles,
} from "@/features/dev/dev-kit";
import { SideConfirm } from "./shared";

const emptyDraft: OAuth2ClientDraft = {
  client_name: "",
  client_uri: "",
  client_type: "confidential",
  redirect_uris: [],
  post_logout_redirect_uris: [],
  grant_types: ["authorization_code", "refresh_token"],
  scopes: ["openid", "profile", "email"],
};

export default function SSOClientsPage() {
  const { t } = useI18n();
  const brand = useBrand();
  const pathname = usePathname();
  // Registering, editing, rotating and deleting all need developer.manage;
  // a member with only developer.read gets the list and nothing else.
  const { allowed: canManage } = useAccess("sso_clients.manage");
  const [error, setError] = useState("");
  // "" nothing picked, "new" the register form, else a client_id.
  const [sel, setSel] = useState("");
  const [editing, setEditing] = useState(false);
  const [revealed, setRevealed] = useState<OAuth2Client | null>(null);
  const [confirming, setConfirming] = useState<"delete" | "rotate" | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    data,
    loading,
    reload: load,
  } = useResource<{
    apps: OAuth2Client[];
    scopes: OAuth2Scope[];
    grantTypes: string[];
    endpoints: Record<string, string>;
  }>(
    async () => {
      setError("");
      const [list, vocabulary, urls] = await Promise.all([api.getSSOClients(), api.getSSOClientScopes(), api.getSSOClientEndpoints()]);
      return { apps: list || [], scopes: vocabulary.scopes || [], grantTypes: vocabulary.grant_types || [], endpoints: urls || {} };
    },
    {
      initial: { apps: [], scopes: [], grantTypes: [], endpoints: {} },
      onError: (err) => setError(describeError(err, t, t("base.message.error"))),
    },
  );
  const { apps, scopes, grantTypes, endpoints } = data;
  const picked = apps.find((a) => a.client_id === sel);
  const typeLabel = (a: { client_type?: string }) =>
    a.client_type === "public" ? t("sso_clients.type.public") : t("sso_clients.type.confidential");

  function pick(id: string) {
    setSel(id);
    setEditing(false);
    setConfirming(null);
    if (revealed?.client_id !== id) setRevealed(null);
  }

  async function run(work: () => Promise<void>) {
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      await work();
    } catch (err) {
      setError(describeError(err, t, t("base.message.error")));
    } finally {
      setSaving(false);
    }
  }

  const save = (draft: OAuth2ClientDraft, clientID?: string) =>
    run(async () => {
      const saved = clientID ? await api.updateSSOClient(clientID, draft) : await api.createSSOClient(draft);
      await load();
      pick(saved.client_id);
      // Only a fresh registration carries a secret worth showing.
      if (saved.client_secret) setRevealed(saved);
    });

  const runConfirmed = (app: OAuth2Client) =>
    run(async () => {
      setConfirming(null);
      if (confirming === "delete") {
        await api.deleteSSOClient(app.client_id);
        pick("");
      } else {
        setRevealed(await api.rotateSSOClientSecret(app.client_id));
      }
      await load();
    });

  const endpointRows: [string, string, { mono: true }][] = (
    [
      ["Issuer", endpoints.issuer],
      ["Discovery", endpoints.discovery],
      ["Authorization", endpoints.authorization_endpoint],
      ["Token", endpoints.token_endpoint],
      ["UserInfo", endpoints.userinfo_endpoint],
      ["JWKS", endpoints.jwks_uri],
    ] as [string, string | undefined][]
  )
    .filter(([, url]) => Boolean(url))
    .map(([k, v]) => [k, v!, { mono: true }]);

  const create = () => pick("new");

  return (
    <DevPage
      path="/dev/apps"
      title={t("sso_clients.apps.title")}
      sub={`${t("sso_clients.view.subtitle")}. ${t("sso_clients.message.pkce_note")}`}
      action={canManage ? <PrimaryButton onClick={create}>{t("sso_clients.action.create")}</PrimaryButton> : null}
    >
      {!canManage && (
        <div className="mb-3.5">
          <ReadOnlyNote permission="sso_clients.manage" />
        </div>
      )}
      {error && <Notice tone="danger">{error}</Notice>}

      <Tiles
        items={[
          { value: apps.length, label: t("sso_clients.apps.tile_clients") },
          { value: apps.filter((a) => !a.disabled).length, label: t("sso_clients.message.active") },
          { value: apps.reduce((n, a) => n + a.redirect_uris.length, 0), label: t("sso_clients.apps.tile_redirects") },
        ]}
      />

      <Label note={t("sso_clients.apps.pick_note")}>{`${t("sso_clients.view.title")} · ${apps.length}`}</Label>
      {loading ? (
        <Notice>
          <span role="status">{t("sso_clients.message.loading")}</span>
        </Notice>
      ) : (
        <Table
          cols={[
            t("sso_clients.apps.col_app"),
            t("sso_clients.apps.col_type"),
            t("sso_clients.field.last_used"),
            t("sso_clients.apps.col_status"),
          ]}
          rows={apps.map((a) => ({
            id: a.client_id,
            title: a.client_name,
            mark: <AppWindow className="size-4" aria-hidden />,
            sub: a.scopes.join(" · "),
            tone: a.disabled ? "gray" : a.client_type === "public" ? "amber" : "green",
            c2: typeLabel(a),
            c3: a.last_used_at ? formatDay(a.last_used_at) : t("sso_clients.message.never_used"),
            pill: a.disabled
              ? { tone: "gray", label: t("sso_clients.message.disabled") }
              : { tone: "green", label: t("sso_clients.message.active") },
          }))}
          picked={sel}
          onPick={pick}
          empty={t("sso_clients.view.empty_body", { brand: brand.name })}
        />
      )}
      {canManage && <AddRow label={t("sso_clients.action.create")} sub={t("sso_clients.apps.add_sub")} onClick={create} />}

      {endpointRows.length > 0 && (
        <>
          <Label note={t("sso_clients.view.endpoints_note")}>{t("sso_clients.view.endpoints_title")}</Label>
          <KV rows={endpointRows} />
        </>
      )}

      <DevSide>
        {sel === "new" && canManage ? (
          <>
            <SideTitle title={t("sso_clients.view.create_title")} sub={t("sso_clients.message.secret_once_note")} />
            <AppForm
              key="new"
              initial={emptyDraft}
              isNew
              scopes={scopes}
              grantTypes={grantTypes}
              busy={saving}
              onCancel={() => pick("")}
              onSave={(d) => void save(d)}
            />
          </>
        ) : picked && editing ? (
          <>
            <SideTitle title={picked.client_name} sub={`${t("sso_clients.view.edit_title")} · ${typeLabel(picked)}`} />
            <AppForm
              key={picked.client_id}
              initial={toDraft(picked)}
              scopes={scopes}
              grantTypes={grantTypes}
              busy={saving}
              onCancel={() => setEditing(false)}
              onSave={(d) => void save(d, picked.client_id)}
            />
          </>
        ) : picked ? (
          <>
            <SideTitle title={picked.client_name} sub={`${t("sso_clients.view.edit_title")} · ${typeLabel(picked)}`} />
            {revealed?.client_secret && revealed.client_id === picked.client_id ? (
              <SideSecret label={t("sso_clients.message.secret_once")} value={revealed.client_secret} onDone={() => setRevealed(null)} />
            ) : null}
            <SideInfo
              rows={[
                [
                  "client_id",
                  <span key="id" className="font-mono text-xs break-all">
                    {picked.client_id}
                  </span>,
                ],
                ["Secret", picked.client_type === "public" ? t("sso_clients.message.no_secret") : t("sso_clients.message.secret_hidden")],
                [t("sso_clients.field.scopes"), picked.scopes.join(" ")],
                [t("sso_clients.field.redirect_uris"), picked.redirect_uris.join(", ") || "—"],
                [t("sso_clients.field.post_logout_redirect_uris"), (picked.post_logout_redirect_uris || []).join(", ") || "—"],
                [t("sso_clients.field.grant_types"), picked.grant_types.join(", ")],
                [t("sso_clients.field.created"), formatDay(picked.created_at)],
                [
                  t("sso_clients.field.last_used"),
                  picked.last_used_at ? formatDay(picked.last_used_at) : t("sso_clients.message.never_used"),
                ],
              ]}
            />
            {!canManage ? (
              <SideAction href={`${pathname}/redirects`}>{t("sso_clients.action.view_redirects")}</SideAction>
            ) : confirming ? (
              <SideConfirm
                text={confirming === "delete" ? t("sso_clients.message.delete_warning") : t("sso_clients.message.rotate_warning")}
                label={confirming === "delete" ? t("base.action.delete") : t("sso_clients.action.rotate")}
                onConfirm={() => void runConfirmed(picked)}
                onCancel={() => setConfirming(null)}
              />
            ) : (
              <>
                {picked.disabled && (
                  <SideAction
                    tone="primary"
                    disabled={saving}
                    onClick={() => void save({ ...toDraft(picked), disabled: false }, picked.client_id)}
                  >
                    {t("sso_clients.action.enable")}
                  </SideAction>
                )}
                <SideAction onClick={() => setEditing(true)}>{t("sso_clients.action.edit")}</SideAction>
                {picked.client_type !== "public" && (
                  <SideAction onClick={() => setConfirming("rotate")}>{t("sso_clients.action.rotate")}</SideAction>
                )}
                <SideAction href={`${pathname}/redirects`}>{t("sso_clients.action.view_redirects")}</SideAction>
                {!picked.disabled && (
                  <SideAction disabled={saving} onClick={() => void save({ ...toDraft(picked), disabled: true }, picked.client_id)}>
                    {t("sso_clients.action.disable")}
                  </SideAction>
                )}
                <SideAction tone="danger" onClick={() => setConfirming("delete")}>
                  {t("base.action.delete")}
                </SideAction>
              </>
            )}
          </>
        ) : (
          <SideHint>{t("sso_clients.apps.hint")}</SideHint>
        )}
      </DevSide>
    </DevPage>
  );
}

function toDraft(app: OAuth2Client): OAuth2ClientDraft {
  return {
    client_name: app.client_name,
    client_uri: app.client_uri || "",
    client_type: app.client_type,
    redirect_uris: app.redirect_uris,
    post_logout_redirect_uris: app.post_logout_redirect_uris || [],
    grant_types: app.grant_types,
    scopes: app.scopes,
    disabled: app.disabled,
  };
}

const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

function AppForm({
  initial,
  isNew,
  scopes,
  grantTypes,
  busy,
  onCancel,
  onSave,
}: {
  initial: OAuth2ClientDraft;
  isNew?: boolean;
  scopes: OAuth2Scope[];
  grantTypes: string[];
  busy: boolean;
  onCancel: () => void;
  onSave: (draft: OAuth2ClientDraft) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(initial);
  const [uris, setUris] = useState(initial.redirect_uris.join("\n"));
  const [logoutUris, setLogoutUris] = useState((initial.post_logout_redirect_uris || []).join("\n"));
  const id = useId();

  function toggle(field: "scopes" | "grant_types", value: string) {
    setDraft((d) => {
      const current = d[field] || [];
      return { ...d, [field]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value] };
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...draft, redirect_uris: lines(uris), post_logout_redirect_uris: lines(logoutUris) });
      }}
    >
      <Field className="mt-3">
        <FieldLabel htmlFor={`${id}-name`}>{`${t("sso_clients.field.name")} *`}</FieldLabel>
        <Input
          id={`${id}-name`}
          value={draft.client_name}
          onChange={(e) => setDraft({ ...draft, client_name: e.target.value })}
          placeholder="shop.example.mn"
          required
        />
      </Field>
      {/* Exact matching is what stops a code being delivered somewhere else. */}
      <Field className="mt-3">
        <FieldLabel htmlFor={`${id}-uris`}>{`${t("sso_clients.field.redirect_uris")} *`}</FieldLabel>
        <Textarea
          id={`${id}-uris`}
          className="[&_textarea]:font-mono"
          value={uris}
          onChange={(e) => setUris(e.target.value)}
          placeholder={"https://shop.example.mn/callback\nhttp://localhost:3000/callback"}
        />
      </Field>
      {/* Matched exactly too: an unchecked return address would make the logout endpoint an open redirector. */}
      <Field className="mt-3">
        <FieldLabel htmlFor={`${id}-logout`}>{t("sso_clients.field.post_logout_redirect_uris")}</FieldLabel>
        <Textarea
          id={`${id}-logout`}
          className="[&_textarea]:font-mono"
          value={logoutUris}
          onChange={(e) => setLogoutUris(e.target.value)}
          placeholder={t("sso_clients.hint.post_logout_redirect_uris")}
        />
      </Field>
      <Field className="mt-3">
        <FieldLabel htmlFor={`${id}-homepage`}>{t("sso_clients.field.homepage")}</FieldLabel>
        <Input
          id={`${id}-homepage`}
          className="font-mono"
          value={draft.client_uri || ""}
          onChange={(e) => setDraft({ ...draft, client_uri: e.target.value })}
          placeholder="https://"
        />
      </Field>

      {isNew && (
        <div role="radiogroup" aria-label={t("sso_clients.field.client_type")}>
          <div className="mt-3 text-sm font-semibold">{t("sso_clients.field.client_type")}</div>
          {(["confidential", "public"] as const).map((type) => (
            <Option
              key={type}
              on={draft.client_type === type}
              label={type === "public" ? t("sso_clients.type.public") : t("sso_clients.type.confidential")}
              sub={type === "public" ? t("sso_clients.type.public_hint") : t("sso_clients.type.confidential_hint")}
              onPick={() => setDraft({ ...draft, client_type: type })}
            />
          ))}
        </div>
      )}

      <div className="mt-3 text-sm font-semibold">{t("sso_clients.field.grant_types")}</div>
      <Chips
        options={grantTypes.map((g) => ({ id: g, label: <span className="font-mono">{g}</span> }))}
        value={draft.grant_types || []}
        onToggle={(g) => toggle("grant_types", g)}
      />

      <div className="mt-3 text-sm font-semibold">{t("sso_clients.field.scopes")}</div>
      <Chips
        options={scopes.map((s) => ({ id: s.name, label: s.name }))}
        value={draft.scopes || []}
        onToggle={(s) => toggle("scopes", s)}
      />

      <PrimaryButton type="submit" disabled={busy} className="mt-4 w-full">
        {isNew ? t("sso_clients.action.create") : t("base.action.save")}
      </PrimaryButton>
      <SideAction onClick={onCancel}>{t("base.action.cancel")}</SideAction>
    </form>
  );
}
