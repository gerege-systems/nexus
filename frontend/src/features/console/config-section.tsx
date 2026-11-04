"use client";

/**
 * How the platform behaves, and what is switched on.
 *
 * Two lists on one screen because they are the same question asked twice —
 * "what is this deployment doing right now" — and an operator during an
 * incident should not have to remember which of two pages holds the answer.
 *
 * A credential says where its value came from; every change to a setting is
 * recorded in the operator audit trail with its reason.
 */

import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, ListChecks, SlidersHorizontal, ToggleLeft, ToggleRight, X } from "lucide-react";

import { useAction } from "@/features/console/action";
import ItemCard from "@/features/console/item-card";
import { cp, type Credential, type Setting } from "@/features/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { configLabel } from "@/features/console/config-label";
import { useUnsavedChanges } from "@/shared/hooks/use-unsaved-changes";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Spinner,
} from "@gerege-systems/ui";
import { formatMoment } from "@/shared/datetime";
import { keepTypedInput } from "@/shared/dialog";

/** The pages Settings → Configuration is split into. */
export type ConfigSectionId = "general" | "signin" | "ai" | "monitoring" | "integrations";

// Which page a setting or a key belongs on, by its name's prefix — so a
// setting added later lands on the page its name says, not on none.
const SIGNIN_KEYS = ["platform.access_mode"];
export function settingSection(key: string): ConfigSectionId {
  if (key.startsWith("auth.") || SIGNIN_KEYS.includes(key)) return "signin";
  if (key.startsWith("ai.")) return "ai";
  if (key.startsWith("observability.")) return "monitoring";
  // Which connectors organisations are offered (connector.<provider>_shown).
  if (key.startsWith("connector.")) return "integrations";
  return "general";
}
const SIGNIN_CREDENTIAL = /^(eid|auth|google|apple|facebook|x|github)\.|_login/;
// The connectors' OAuth clients (google.oauth_*, dropbox.*) are not sign-in:
// they let an organisation connect its Drive, Dropbox or Meet, so they sit with
// the other outside systems even though google. is otherwise a sign-in prefix.
const CONNECTOR_CREDENTIAL = /^(google\.oauth_|dropbox\.)/;
export function credentialSection(name: string): ConfigSectionId {
  if (name.startsWith("ai.")) return "ai";
  if (CONNECTOR_CREDENTIAL.test(name)) return "integrations";
  if (SIGNIN_CREDENTIAL.test(name)) return "signin";
  return "integrations";
}

// The sign-in page leads with the platform's own ways in: eID, who may come in
// at all, the username and password, and where a session opens; then the
// outside providers, Google before the rarer ones. The rest keep their order.
const SIGNIN_LEAD = [
  "platform.access_mode",
  "auth.username_login",
  "auth.signin_landing",
  "auth.apple_login",
  "auth.facebook_login",
  "auth.google_login",
  "auth.google_allowed_domains",
];
function eidFirst<T>(items: T[], name: (item: T) => string): T[] {
  const rank = (item: T) =>
    /(^|\.)eid[._]/.test(name(item)) ? -1 : SIGNIN_LEAD.indexOf(name(item)) === -1 ? SIGNIN_LEAD.length : SIGNIN_LEAD.indexOf(name(item));
  return [...items].sort((a, b) => rank(a) - rank(b));
}

/**
 * One part of the console's Платформ page (features/console/platform-settings),
 * which shows them all on one screen. `embedded` is every part but the first:
 * a section heading rather than the page's, and the deployment's warnings said
 * once, by the first.
 */
export default function ConfigSection({ section, embedded }: { section: ConfigSectionId; embedded?: boolean }) {
  const { t } = useI18n();
  const action = useAction();

  const [settings, setSettings] = useState<Setting[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [failure, setFailure] = useState("");
  const [editing, setEditing] = useState<Setting | null>(null);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [sealing, setSealing] = useState(true);
  const [editingCredential, setEditingCredential] = useState<Credential | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const [config, keys] = await Promise.all([cp.settings(), cp.credentials()]);
      setSettings(config.settings);
      setWarnings(config.warnings ?? []);
      setCredentials(keys.credentials);
      setSealing(keys.sealing_configured);
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setLoaded(true);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  // Opening the site has its own screen, which checks readiness first.
  const shownSettings = eidFirst(
    settings.filter((setting) => setting.key !== "platform.launched" && settingSection(setting.key) === section),
    (setting) => setting.key,
  );
  const shownCredentials = eidFirst(
    credentials.filter((credential) => credentialSection(credential.name) === section),
    (credential) => credential.name,
  );

  return (
    <div id={section} className="scroll-mt-6 space-y-6">
      <div>
        {embedded ? (
          <h2 className="text-xl font-semibold text-foreground">{t(`cp.config.${section}`)}</h2>
        ) : (
          <h1 className="text-2xl font-semibold text-foreground">{t(`cp.config.${section}`)}</h1>
        )}
        <p className="mt-1 text-sm text-muted">{t(`cp.config.${section}_hint`)}</p>
      </div>

      {(embedded ? [] : warnings).map((warning) => (
        <p key={warning} className="text-sm rounded-lg bg-warning-soft border border-warning-border text-warning px-4 py-3">
          {warning}
        </p>
      ))}
      {/* Every section reads the same two lists: the first says a failure, once. */}
      {failure && !embedded && (
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {failure}
        </p>
      )}

      {!loaded && (
        <p role="status" className="inline-flex items-center gap-2 text-sm text-muted">
          <Spinner size="sm" decorative />
          {t("base.message.loading")}
        </p>
      )}

      {shownSettings.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">{t("cp.section.settings")}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shownSettings.map((setting) => {
              const on = setting.current === "true";
              return (
                <ItemCard
                  key={setting.key}
                  icon={
                    setting.kind === "bool" ? (
                      on ? (
                        <ToggleRight />
                      ) : (
                        <ToggleLeft />
                      )
                    ) : setting.kind === "enum" ? (
                      <ListChecks />
                    ) : (
                      <SlidersHorizontal />
                    )
                  }
                  title={configLabel("setting", setting.key, t)}
                  description={setting.description}
                  status={
                    setting.kind === "bool" ? (
                      <Badge variant="subtle" tone={on ? "success" : "neutral"} dot>
                        {t(on ? "cp.state.on" : "cp.state.off")}
                      </Badge>
                    ) : undefined
                  }
                  meta={
                    <>
                      {setting.kind !== "bool" && (
                        <span className="font-mono text-foreground">{setting.current === "" ? "—" : setting.current}</span>
                      )}
                      {/* Set in the environment: an edit here is overwritten on the next deploy. */}
                      {setting.source === "environment" && <Badge tone="neutral">{t("cp.source.environment")}</Badge>}
                      <span className="font-mono">{setting.key}</span>
                    </>
                  }
                  actions={
                    setting.kind === "bool" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          action.run({
                            title: on ? t("cp.action.turn_off") : t("cp.action.turn_on"),
                            detail: configLabel("setting", setting.key, t),
                            perform: () => cp.setSetting(setting.key, on ? "false" : "true"),
                            onDone: load,
                          })
                        }
                        aria-label={`${on ? t("cp.action.turn_off") : t("cp.action.turn_on")}: ${configLabel("setting", setting.key, t)}`}
                      >
                        {on ? t("cp.action.turn_off") : t("cp.action.turn_on")}
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => setEditing(setting)}>
                        {t("cp.action.change")}
                      </Button>
                    )
                  }
                />
              );
            })}
          </div>
        </section>
      )}

      {shownCredentials.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">{t("cp.section.credentials")}</h2>
            <p className="mt-1 text-sm text-muted">{t("cp.hint.credentials")}</p>
          </div>
          {!sealing && (
            <p className="text-sm rounded-lg bg-warning-soft text-warning border border-warning-border px-3 py-2">
              {t("cp.message.sealing_off")}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shownCredentials.map((credential) => (
              <ItemCard
                key={credential.name}
                icon={<KeyRound />}
                title={configLabel("credential", credential.name, t)}
                description={credential.description}
                status={
                  <Badge
                    variant="subtle"
                    tone={credential.source === "database" ? "success" : credential.source === "environment" ? "neutral" : "warning"}
                    dot
                  >
                    {t(`cp.source.${credential.source}`)}
                  </Badge>
                }
                meta={
                  <>
                    {/* The last four characters, and only of a value long enough that
                        four does not give it away. It is how an operator tells two
                        keys apart and sees that a rotation landed. */}
                    {credential.hint && <span className="font-mono">…{credential.hint}</span>}
                    {credential.updated_at && <span>{formatMoment(credential.updated_at)}</span>}
                    <span className="font-mono">{credential.env}</span>
                  </>
                }
                actions={
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!sealing}
                      onClick={() => setEditingCredential(credential)}
                      leadingIcon={<KeyRound />}
                    >
                      {t("cp.action.set_credential")}
                    </Button>
                    {credential.source === "database" && (
                      <IconButton
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          action.run({
                            title: t("cp.action.clear_credential"),
                            detail: credential.name,
                            danger: true,
                            perform: () => cp.clearCredential(credential.name),
                            onDone: load,
                          })
                        }
                        aria-label={`${t("cp.action.clear_credential")}: ${credential.name}`}
                        icon={<X />}
                      />
                    )}
                  </>
                }
              />
            ))}
          </div>
        </section>
      )}

      {editing && (
        <SettingDialog
          setting={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}

      {editingCredential && (
        <CredentialDialog
          credential={editingCredential}
          onClose={() => setEditingCredential(null)}
          onSaved={() => {
            setEditingCredential(null);
            void load();
          }}
        />
      )}

      {action.dialog}
    </div>
  );
}

/**
 * Setting a credential.
 *
 * The field starts empty and there is nothing to prefill it with: no route
 * returns a stored value, so what is on screen is what is being typed now. A
 * dialog that showed the current key would be the one place in this console
 * where a stolen session is worth more than the actions it can take.
 */
function CredentialDialog({ credential, onClose, onSaved }: { credential: Credential; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [value, setValue] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  useUnsavedChanges(value !== "");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.setCredential(credential.name, value);
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader className="pb-0">
            <DialogTitle>{configLabel("credential", credential.name, t)}</DialogTitle>
            <DialogDescription>{credential.description}</DialogDescription>
            {credential.docs && (
              <a href={credential.docs} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-info hover:underline">
                {credential.docs}
              </a>
            )}
          </DialogHeader>

          <p className="text-xs text-muted">{t("cp.message.credential_write_only")}</p>

          {failure && <p className="text-sm rounded-lg bg-warning-soft text-warning border border-warning-border px-3 py-2">{failure}</p>}

          <Input
            type="password"
            label={t("cp.field.value")}
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            required
            className="font-mono"
          />

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("cp.action.set_credential")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The AI data policies, strictest first: a move to the right loosens (llm.Policies). */
const AI_POLICIES = ["off", "blind", "public", "local"];

function SettingDialog({ setting, onClose, onSaved }: { setting: Setting; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [value, setValue] = useState(setting.current);
  const [reason, setReason] = useState("");
  // Letting more data reach a model is said in words (the server refuses it otherwise).
  const loosens = setting.key === "ai.data_policy" && AI_POLICIES.indexOf(value) > AI_POLICIES.indexOf(setting.current);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  useUnsavedChanges(value !== setting.current);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.setSetting(setting.key, value, reason.trim());
      onSaved();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader className="pb-0">
            <DialogTitle>{configLabel("setting", setting.key, t)}</DialogTitle>
            <DialogDescription>{setting.description}</DialogDescription>
          </DialogHeader>

          {failure && <p className="text-sm rounded-lg bg-warning-soft text-warning border border-warning-border px-3 py-2">{failure}</p>}

          {setting.kind === "enum" || setting.kind === "bool" ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="setting-value" className="text-sm font-medium text-foreground">
                {t("cp.field.value")}
              </label>
              <Select value={value} onValueChange={setValue}>
                <SelectTrigger id="setting-value" aria-describedby="setting-value-default" />
                <SelectContent>
                  {(setting.kind === "bool" ? ["false", "true"] : (setting.options ?? [])).map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span id="setting-value-default" className="text-xs text-muted">
                {t("cp.field.default")}: <span className="font-mono">{setting.default || "—"}</span>
                {setting.env ? ` · ${setting.env}` : ""}
              </span>
            </div>
          ) : (
            <Input
              label={t("cp.field.value")}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="[&_input]:font-mono [&_input]:text-sm"
              helperText={
                <>
                  {t("cp.field.default")}: <span className="font-mono">{setting.default || "—"}</span>
                  {setting.env ? ` · ${setting.env}` : ""}
                </>
              }
            />
          )}

          {loosens && (
            <Input
              label={t("cp.field.reason")}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              helperText={t("cp.hint.ai_policy_loosens")}
              required
            />
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy} disabled={loosens && !reason.trim()}>
              {t("cp.action.confirm")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
