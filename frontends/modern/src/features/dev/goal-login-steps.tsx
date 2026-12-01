"use client";

/**
 * «{brand}-аар нэвтрүүлэх»'s steps and its results (goal-login.tsx). Each step is one field or one choice and its
 * button saves: a new app is made at «Буцах хаяг» (authorization_code needs one), a machine key at «Эрх». The return
 * addresses are matched exactly (the security boundary), so each is shown with the rule it falls under.
 */
import { useState, type ReactNode } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { api, type ClientActivity, type ConsentRecord, type OAuth2Client, type OAuth2ClientDraft, type OAuth2Scope } from "@/shell/api";
import { useBrand } from "@/shared/brand-context";
import { formatDay } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { useDev } from "@/features/dev/console-data";
import { lines, uriKind, type Plat } from "@/features/dev/goal-login-code";
import { Card, KV, MiniRows, Toggles } from "@/features/dev/console-kit";
import { type Ready, type Step } from "@/features/dev/step-panel";

export type Sure = { title: string; text: string; yes: string; run: () => Promise<unknown> };

const draftOf = (a: OAuth2Client): OAuth2ClientDraft => ({
  client_name: a.client_name,
  client_uri: a.client_uri || "",
  client_type: a.client_type,
  redirect_uris: a.redirect_uris,
  post_logout_redirect_uris: a.post_logout_redirect_uris || [],
  grant_types: a.grant_types,
  scopes: a.scopes,
  disabled: a.disabled,
});

export function useLoginSteps({
  plat,
  app,
  offered,
  label,
  canManage,
  onMade,
  onTry,
}: {
  plat: Plat;
  app?: OAuth2Client;
  offered: OAuth2Scope[];
  label: (s: OAuth2Scope) => string;
  canManage: boolean;
  onMade: (made: OAuth2Client) => void;
  onTry: () => void;
}) {
  const { t } = useI18n();
  const d = useDev();
  const server = plat === "server";
  const [name, setName] = useState(app?.client_name ?? "");
  const [named, setNamed] = useState(false);
  const [back, setBack] = useState((app?.redirect_uris ?? []).join("\n"));
  const [chosen, setChosen] = useState<string[]>(app?.scopes ?? (server ? [] : ["openid", "profile", "email"]));
  const [logout, setLogout] = useState((app?.post_logout_redirect_uris ?? []).join("\n"));
  const [home, setHome] = useState(app?.client_uri ?? "");
  const [grants, setGrants] = useState<string[]>(app?.grant_types ?? []);
  const ro = canManage ? undefined : t("devc.read_only");

  const update = async (change: Partial<OAuth2ClientDraft>) => {
    if (!app) return;
    await api.updateSSOClient(app.client_id, { ...draftOf(app), ...change });
    await d.reload();
  };
  const make = async (redirect: string[], scopes: string[]) => {
    const made = await api.createSSOClient({
      client_name: name.trim(),
      client_type: plat === "mobile" ? "public" : "confidential",
      redirect_uris: redirect,
      grant_types: server ? ["client_credentials"] : ["authorization_code", "refresh_token"],
      scopes,
    });
    await d.reload();
    onMade(made);
  };
  const field = (id: string, text: string, input: ReactNode, hint?: string) => (
    <Field>
      <FieldLabel htmlFor={id}>{text}</FieldLabel>
      {input}
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  );

  const nameStep: Step = {
    id: "name",
    name: server ? t("devc.login.key_name") : t("devc.login.name"),
    what: app ? `${app.client_name} · ${app.client_id}` : named ? name : t("devc.login.name_what"),
    done: !!app || named,
    title: server ? t("devc.login.key_title") : t("devc.login.name_title"),
    text: server ? t("devc.login.key_text") : t("devc.login.name_text"),
    body: field(
      "dv-name",
      t("devc.login.name"),
      <Input id="dv-name" value={name} placeholder={t("devc.login.name_ph")} onChange={(e) => setName(e.target.value)} />,
    ),
    act: app
      ? {
          label: t("base.action.save"),
          note: ro ?? t("devc.login.name_note"),
          disabled: !canManage || !name.trim() || name.trim() === app.client_name,
          run: () => update({ client_name: name.trim() }),
        }
      : {
          label: t("devc.continue"),
          note: ro ?? t("devc.login.then_back"),
          disabled: !canManage || !name.trim(),
          run: () => setNamed(true),
        },
  };
  const scopeToggles = (
    <Toggles
      items={offered.map((s) => ({ id: s.name, name: label(s), what: s.sensitive ? t("devc.login.sensitive") : s.name }))}
      value={chosen}
      onChange={setChosen}
      disabled={!canManage}
    />
  );
  if (server) {
    const scopeStep: Step = {
      id: "ask",
      name: t("devc.login.key_scopes"),
      what: app ? app.scopes.join(" ") || "—" : t("devc.login.key_scopes_what"),
      done: !!app,
      title: t("devc.login.key_scopes_title"),
      text: t("sso_clients.keys.explainer"),
      body: scopeToggles,
      act: app
        ? {
            label: t("base.action.save"),
            note: ro ?? t("devc.login.ask_note"),
            disabled: !canManage,
            run: () => update({ scopes: chosen }),
          }
        : {
            label: t("sso_clients.keys.create"),
            note: ro ?? t("devc.login.secret_once"),
            disabled: !canManage || !named || !chosen.length,
            run: () => make([], chosen),
          },
    };
    const ready: Ready = {
      title: t("devc.state.ready"),
      text: t("devc.login.key_ready"),
      act: {
        label: t("devc.login.new_key"),
        note: t("devc.login.secret_once"),
        disabled: !canManage,
        run: () => onMade({ client_id: "new" } as OAuth2Client),
      },
    };
    return { steps: [nameStep, scopeStep], extraStep: nameStep, ready, chosen, update };
  }

  const uris = lines(back);
  const kinds = { https: t("devc.login.uri.https"), loopback: t("devc.login.uri.loopback"), custom: t("devc.login.uri.custom") };
  const steps: Step[] = [
    nameStep,
    {
      id: "back",
      name: t("devc.login.back"),
      what: app?.redirect_uris.join(", ") || t("devc.login.back_what"),
      done: !!app && app.redirect_uris.length > 0,
      title: t("devc.login.back_title"),
      text: t("devc.login.back_text"),
      body: (
        <>
          {field(
            "dv-back",
            t("devc.login.back"),
            <Textarea
              id="dv-back"
              className="font-mono"
              value={back}
              placeholder={plat === "web" ? "https://app.example.mn/callback" : "com.example.app:/callback"}
              onChange={(e) => setBack(e.target.value)}
            />,
            plat === "web" ? t("devc.login.back_rule_web") : t("devc.login.back_rule_mobile"),
          )}
          <MiniRows rows={uris.map((u) => ({ id: u, name: <span className="font-mono">{u}</span>, what: kinds[uriKind(u)] }))} />
        </>
      ),
      act: app
        ? {
            label: t("base.action.save"),
            note: ro ?? t("devc.login.back_note"),
            disabled: !canManage || !uris.length,
            run: () => update({ redirect_uris: uris }),
          }
        : {
            label: t("devc.login.create"),
            note: ro ?? (plat === "web" ? t("devc.login.secret_once") : t("devc.login.no_secret")),
            disabled: !canManage || !uris.length || !named,
            run: () => make(uris, ["openid", "profile", "email"]),
          },
    },
    {
      id: "ask",
      name: t("devc.login.ask"),
      what: app ? app.scopes.join(", ") : t("devc.login.ask_what"),
      done: !!app && app.scopes.length > 1,
      title: t("devc.login.ask_title"),
      text: t("devc.login.ask_text"),
      body: scopeToggles,
      act: {
        label: t("base.action.save"),
        note: ro ?? t("devc.login.ask_note"),
        disabled: !canManage || !app,
        run: () => update({ scopes: [...new Set(["openid", ...chosen])] }),
      },
    },
    {
      id: "on",
      name: t("devc.login.on"),
      what: app?.disabled ? t("sso_clients.message.disabled") : t("devc.login.on_what"),
      done: !!app && !app.disabled,
      title: t("devc.login.on_title"),
      text: t("devc.login.on_text"),
      act: {
        label: t("sso_clients.action.enable"),
        note: ro ?? t("devc.login.on_note"),
        disabled: !canManage || !app,
        run: () => update({ disabled: false }),
      },
    },
  ];
  const extraStep: Step = {
    id: "extra",
    now: t("devc.login.extra"),
    name: t("devc.login.extra"),
    what: t("devc.login.extra_what"),
    done: true,
    title: t("devc.login.extra_title"),
    body: (
      <>
        {field(
          "dv-logout",
          t("sso_clients.field.post_logout_redirect_uris"),
          <Textarea id="dv-logout" className="font-mono" value={logout} onChange={(e) => setLogout(e.target.value)} />,
          t("sso_clients.hint.post_logout_redirect_uris"),
        )}
        {field(
          "dv-home",
          t("sso_clients.field.homepage"),
          <Input id="dv-home" className="font-mono" placeholder="https://" value={home} onChange={(e) => setHome(e.target.value)} />,
        )}
        <Toggles
          items={["authorization_code", "refresh_token", "client_credentials"]
            .filter((g) => plat === "web" || g !== "client_credentials")
            .map((g) => ({ id: g, name: g, what: t(`devc.login.grant.${g}`) }))}
          value={grants}
          onChange={setGrants}
          disabled={!canManage}
        />
      </>
    ),
    act: {
      label: t("base.action.save"),
      note: ro ?? t("devc.login.extra_note"),
      disabled: !canManage || !grants.length,
      run: () => update({ post_logout_redirect_uris: lines(logout), client_uri: home.trim(), grant_types: grants }),
    },
  };
  const ready: Ready = {
    title: t("devc.state.ready"),
    text: t("devc.login.ready"),
    act: { label: t("devc.login.try"), note: t("devc.login.try_note"), disabled: !app?.redirect_uris.length, run: onTry },
  };
  return { steps, extraStep, ready, chosen, update };
}

/** What the partner's app shows: its sign-in button, then what the consent screen asks. */
export function LoginPreview({
  chosen,
  scopes,
  label,
  appName,
}: {
  chosen: string[];
  scopes: OAuth2Scope[];
  label: (s: OAuth2Scope) => string;
  appName?: string;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  const asked = scopes.filter((s) => chosen.includes(s.name));
  return (
    <>
      <Card title={t("devc.login.seen_button")}>
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <b className="text-[length:var(--t-20)] font-extrabold">{t("devc.login.welcome")}</b>
          <span className="flex h-12 w-full items-center justify-center gap-2 rounded-[var(--r-btn)] bg-primary text-[length:var(--t-14)] font-extrabold text-primary-foreground">
            {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
            <img src={brand.logoUrl} alt="" width={24} height={24} className="size-6 rounded-full bg-surface object-contain" />
            {t("devc.login.button", { brand: brand.shortName })}
          </span>
          <small className="text-[length:var(--t-12)] text-muted-foreground">{t("devc.login.button_note")}</small>
        </div>
      </Card>
      <Card title={t("sso_clients.scopes.consent_preview")}>
        <p className="m-0 mb-2 text-[length:var(--t-14)] font-bold">
          {t("devc.login.consent_head", { app: appName || t("devc.login.your_app") })}
        </p>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {asked.map((s) => (
            <li key={s.name} className={cn("text-[length:var(--t-14)]", s.sensitive && "font-bold")}>
              ✓ {label(s)}
              {s.sensitive ? (
                <small className="ms-1 text-[length:var(--t-12)] text-muted-foreground">· {t("devc.login.sensitive")}</small>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

/** Who holds what: the app's live tokens, the people who consented (each withdrawable). */
export function Usage({
  app,
  audit,
  canManage,
  withdraw,
}: {
  app: OAuth2Client;
  audit: { clients: ClientActivity[]; consents: ConsentRecord[] };
  canManage: boolean;
  withdraw: (c: ConsentRecord) => void;
}) {
  const { t } = useI18n();
  const a = audit.clients.find((c) => c.client_id === app.client_id);
  const consents = audit.consents.filter((c) => c.client_id === app.client_id);
  return (
    <Card title={t("devc.login.usage")}>
      <KV
        rows={[
          [t("sso_clients.audit.active_access"), String(a?.active_access_tokens ?? 0)],
          [t("sso_clients.audit.active_refresh"), String(a?.active_refresh_tokens ?? 0)],
          [t("sso_clients.audit.consented"), String(a?.consented_users ?? consents.length)],
          [t("sso_clients.field.last_used"), app.last_used_at ? formatDay(app.last_used_at) : t("sso_clients.message.never_used")],
        ]}
      />
      <MiniRows
        rows={consents.map((c) => ({
          id: c.user_id,
          name: c.user_name || c.user_email,
          what: `${c.scopes.join(" ")} · ${formatDay(c.granted_at)}`,
          action: canManage ? { label: t("sso_clients.audit.withdraw"), run: () => withdraw(c) } : undefined,
        }))}
      />
    </Card>
  );
}
