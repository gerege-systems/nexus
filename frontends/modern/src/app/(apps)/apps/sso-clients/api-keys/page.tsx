"use client";

/**
 * API keys — machine-to-machine credentials.
 *
 * Not a second credential system beside OAuth2: a key here *is* a confidential
 * client registered for the client_credentials grant. Keeping them in one store
 * means a key can be audited, scoped and revoked by the same machinery as
 * everything else, and the screen says so rather than pretending otherwise.
 */

import { KeyRound } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useResource } from "@/shared/hooks/use-resource";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, type OAuth2Client, type OAuth2Scope } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { ReadOnlyNote, useAccess } from "@/shell/permissions";
import { formatDay, relativeDate } from "@/shared/datetime";
import {
  AddRow,
  Chips,
  Code,
  DevPage,
  DevSide,
  Label,
  Notice,
  PrimaryButton,
  SideAction,
  SideHint,
  SideInfo,
  SideSecret,
  SideTitle,
  Table,
} from "@/features/dev/dev-kit";
import { SideConfirm } from "../shared";

export default function ApiKeysPage() {
  const { t, locale } = useI18n();
  // Every mutation below maps to developer.manage in the gate middleware, so
  // the screen asks the same question before offering the control.
  const { allowed: canManage } = useAccess("sso_clients.manage");
  const [error, setError] = useState("");
  // "" nothing picked, "new" the create form, else a client_id.
  const [sel, setSel] = useState("");
  const [saving, setSaving] = useState(false);
  const [revealed, setRevealed] = useState<OAuth2Client | null>(null);
  const [confirming, setConfirming] = useState<"rotate" | "delete" | null>(null);

  const {
    data,
    loading,
    reload: load,
  } = useResource<{ clients: OAuth2Client[]; scopes: OAuth2Scope[]; endpoints: Record<string, string> }>(
    async () => {
      setError("");
      const [apps, vocabulary, urls] = await Promise.all([api.getSSOClients(), api.getSSOClientScopes(), api.getSSOClientEndpoints()]);
      return { clients: apps || [], scopes: vocabulary.scopes || [], endpoints: urls || {} };
    },
    { initial: { clients: [], scopes: [], endpoints: {} }, onError: (err) => setError(describeError(err, t, t("base.message.error"))) },
  );
  const { clients, scopes, endpoints } = data;

  // A machine credential is exactly a confidential client that can run the
  // client_credentials grant; interactive apps live on the SSO clients screen.
  const keys = useMemo(
    () => clients.filter((c) => c.client_type === "confidential" && c.grant_types.includes("client_credentials")),
    [clients],
  );

  // Identity scopes need a user to be about, so they are not offered here.
  const machineScopes = useMemo(
    () => scopes.filter((s) => !["openid", "profile", "email", "phone", "offline_access"].includes(s.name)),
    [scopes],
  );

  const picked = keys.find((k) => k.client_id === sel);
  const lastUsed = (k: OAuth2Client) => relativeDate(k.last_used_at, t("sso_clients.message.never_used"), locale);

  function pick(id: string) {
    setSel(id);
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

  const create = (name: string, chosen: string[]) =>
    run(async () => {
      const created = await api.createSSOClient({
        client_name: name,
        client_type: "confidential",
        redirect_uris: [],
        grant_types: ["client_credentials"],
        scopes: chosen,
      });
      await load();
      pick(created.client_id);
      if (created.client_secret) setRevealed(created);
    });

  const runConfirmed = (key: OAuth2Client) =>
    run(async () => {
      setConfirming(null);
      if (confirming === "delete") {
        await api.deleteSSOClient(key.client_id);
        pick("");
      } else {
        setRevealed(await api.rotateSSOClientSecret(key.client_id));
      }
      await load();
    });

  return (
    <DevPage path="/dev/apps/keys" title={t("sso_clients.keys.title")} sub={t("sso_clients.keys.subtitle")}>
      <Notice>{t("sso_clients.keys.explainer")}</Notice>
      {!canManage && (
        <div className="mb-3.5">
          <ReadOnlyNote permission="sso_clients.manage" />
        </div>
      )}
      {error && <Notice tone="danger">{error}</Notice>}

      <Label>{`${t("sso_clients.keys.list")} · ${keys.length}`}</Label>
      {loading ? (
        <Notice>
          <span role="status">{t("sso_clients.message.loading")}</span>
        </Notice>
      ) : (
        <Table
          cols={[t("sso_clients.keys.col_name"), "client_id", t("sso_clients.field.last_used"), t("sso_clients.apps.col_status")]}
          rows={keys.map((k) => ({
            id: k.client_id,
            title: k.client_name,
            sub: `${t("sso_clients.field.created")} ${formatDay(k.created_at)}`,
            mark: <KeyRound className="size-4" aria-hidden />,
            tone: k.disabled ? "gray" : "green",
            c2: <span className="font-mono text-xs break-all">{k.client_id}</span>,
            c3: lastUsed(k),
            pill: k.disabled
              ? { tone: "gray", label: t("sso_clients.message.disabled") }
              : { tone: "green", label: t("sso_clients.message.active") },
          }))}
          picked={sel}
          onPick={pick}
          empty={t("sso_clients.keys.empty")}
        />
      )}
      {canManage && <AddRow label={t("sso_clients.keys.create")} sub={t("sso_clients.keys.add_sub")} onClick={() => pick("new")} />}

      {endpoints.token_endpoint && (
        <>
          <Label>{t("sso_clients.keys.curl")}</Label>
          <Code lang="curl">{`curl -X POST ${endpoints.token_endpoint} \\
  -u "${picked?.client_id ?? "<client_id>"}:<client_secret>" \\
  -d "grant_type=client_credentials"`}</Code>
        </>
      )}

      <DevSide>
        {sel === "new" && canManage ? (
          <>
            <SideTitle title={t("sso_clients.keys.create")} sub={t("sso_clients.message.secret_once_note")} />
            <CreateKeyForm scopes={machineScopes} busy={saving} onCancel={() => pick("")} onCreate={(n, s) => void create(n, s)} />
          </>
        ) : picked ? (
          <>
            <SideTitle title={picked.client_name} sub={<span className="font-mono break-all">{picked.client_id}</span>} />
            {revealed?.client_secret && revealed.client_id === picked.client_id ? (
              <SideSecret label={t("sso_clients.message.secret_once")} value={revealed.client_secret} onDone={() => setRevealed(null)} />
            ) : null}
            <SideInfo
              rows={[
                [t("sso_clients.keys.flow"), "client_credentials"],
                [t("sso_clients.field.scopes"), picked.scopes.join(" ") || "—"],
                [t("sso_clients.field.created"), formatDay(picked.created_at)],
                [t("sso_clients.field.last_used"), lastUsed(picked)],
              ]}
            />
            {canManage &&
              (confirming ? (
                <SideConfirm
                  text={confirming === "delete" ? t("sso_clients.message.delete_warning") : t("sso_clients.message.rotate_warning")}
                  label={confirming === "delete" ? t("base.action.delete") : t("sso_clients.action.rotate")}
                  onConfirm={() => void runConfirmed(picked)}
                  onCancel={() => setConfirming(null)}
                />
              ) : (
                <>
                  <SideAction onClick={() => setConfirming("rotate")}>{t("sso_clients.action.rotate")}</SideAction>
                  <SideAction tone="danger" onClick={() => setConfirming("delete")}>
                    {t("base.action.delete")}
                  </SideAction>
                </>
              ))}
          </>
        ) : (
          <SideHint>{t("sso_clients.keys.hint")}</SideHint>
        )}
      </DevSide>
    </DevPage>
  );
}

function CreateKeyForm({
  scopes,
  busy,
  onCancel,
  onCreate,
}: {
  scopes: OAuth2Scope[];
  busy: boolean;
  onCancel: () => void;
  onCreate: (name: string, scopes: string[]) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<string[]>(["erp.read"]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onCreate(name, chosen);
      }}
    >
      <Field className="mt-3">
        <FieldLabel htmlFor={`${id}-name`}>{`${t("sso_clients.keys.col_name")} *`}</FieldLabel>
        <Input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder={t("sso_clients.keys.name_placeholder")}
        />
      </Field>
      <div className="mt-3 text-sm font-semibold">{t("sso_clients.field.scopes")}</div>
      <Chips
        options={scopes.map((s) => ({ id: s.name, label: s.name }))}
        value={chosen}
        onToggle={(s) => setChosen((c) => (c.includes(s) ? c.filter((x) => x !== s) : [...c, s]))}
      />
      <PrimaryButton type="submit" disabled={busy || chosen.length === 0} className="mt-4 w-full">
        {t("sso_clients.keys.create")}
      </PrimaryButton>
      <SideAction onClick={onCancel}>{t("base.action.cancel")}</SideAction>
    </form>
  );
}
