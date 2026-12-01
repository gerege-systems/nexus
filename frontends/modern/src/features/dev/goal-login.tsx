"use client";

/**
 * Goal 2 «{brand}-аар нэвтрүүлэх» (was /dev/apps and its five screens, /dev/oidc's clients): an app signs people in
 * with OpenID Connect, PKCE. The segment picks the app's kind — Вэб (a server that keeps a secret), Утас · SPA (no
 * secret, PKCE alone), Сервер (a machine key, client_credentials). Steps: Аппын нэр · Буцах хаяг · Хэрэглэгчээс юу
 * асуух · Идэвхжүүлэх; «Бусад»: the other apps, a new one, the extra addresses, a new secret, switching off, every
 * token revoked, deleting. The middle: the partner's code with the real issuer and client_id, the OIDC addresses and
 * signing keys (JWKS), and beside them the sign-in button, what the consent screen asks, who holds what.
 */
import { useState } from "react";
import { api, type ClientActivity, type ConsentRecord, type OAuth2Client, type OAuth2Scope, type SigningKey } from "@/shell/api";
import { useAccess } from "@/shell/permissions";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { signInApp, useDev } from "@/features/dev/console-data";
import { loginCode, tryLogin, type Plat } from "@/features/dev/goal-login-code";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Body, Card, CodeCard, KV, Mid, MidHead, MiniRows, SecretPop, Segs, ToolRow, type Row } from "@/features/dev/console-kit";
import { StepPanel, useSignInStep } from "@/features/dev/step-panel";
import { LoginPreview, Usage, useLoginSteps, type Sure } from "@/features/dev/goal-login-steps";

export type LoginData = {
  ep: Record<string, string>;
  scopes: OAuth2Scope[];
  keys: SigningKey[];
  audit: { clients: ClientActivity[]; consents: ConsentRecord[] };
};
const IDENTITY = ["openid", "profile", "email", "phone", "offline_access"];

/** Which of the workspace's clients a platform shows: a phone's are public, a server's machine keys. */
const ofPlat = (p: Plat) => (a: OAuth2Client) =>
  p === "server" ? !signInApp(a) : signInApp(a) && (p === "mobile" ? a.client_type === "public" : a.client_type !== "public");

export default function GoalLogin() {
  const [plat, setPlat] = useState<Plat>(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("platform") === "server" ? "server" : "web",
  );
  const [picked, setPicked] = useState("");
  const d = useDev();
  const mine = d.apps.filter(ofPlat(plat));
  const app = picked === "new" ? undefined : (mine.find((a) => a.client_id === picked) ?? mine[0]);
  return (
    <LoginScreen
      key={`${plat}:${app?.client_id ?? "new"}`}
      plat={plat}
      setPlat={(p) => {
        setPlat(p);
        setPicked("");
      }}
      app={app}
      mine={mine}
      setPicked={setPicked}
    />
  );
}

function LoginScreen({
  plat,
  setPlat,
  app,
  mine,
  setPicked,
}: {
  plat: Plat;
  setPlat: (p: Plat) => void;
  app?: OAuth2Client;
  mine: OAuth2Client[];
  setPicked: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const d = useDev();
  const signIn = useSignInStep("/dev/login");
  const { allowed } = useAccess("sso_clients.manage");
  const canManage = allowed && !!d.me;
  const [secret, setSecret] = useState("");
  const [sure, setSure] = useState<Sure | null>(null);
  const [sureBusy, setSureBusy] = useState(false);
  const step = useState("");
  const { data, reload } = useResource<LoginData>(
    async () => {
      const [ep, vocab, keys, audit] = await Promise.all([
        api.getSSOClientEndpoints().catch(() => ({})),
        api.getSSOClientScopes().catch(() => ({ scopes: [] as OAuth2Scope[], grant_types: [] })),
        api.getSSOSigningKeys().catch(() => ({ keys: [] as SigningKey[], jwks_uri: "" })),
        api.getSSOClientAudit().catch(() => ({ clients: [], consents: [] })),
      ]);
      return {
        ep: ep || {},
        scopes: vocab.scopes || [],
        keys: keys.keys || [],
        audit: { clients: audit.clients || [], consents: audit.consents || [] },
      };
    },
    { initial: { ep: {}, scopes: [], keys: [], audit: { clients: [], consents: [] } } },
  );
  const server = plat === "server";
  const offered = server ? data.scopes.filter((s) => !IDENTITY.includes(s.name)) : data.scopes.filter((s) => s.name !== "openid");
  const label = (s: OAuth2Scope) => (locale === "mn" ? s.title_mn || s.description_mn : s.title || s.description) || s.name;
  const flow = useLoginSteps({
    plat,
    app,
    offered,
    label,
    canManage,
    onMade: (made) => {
      if (made.client_secret) setSecret(made.client_secret);
      setPicked(made.client_id);
    },
    onTry: () => app && void tryLogin(data.ep, app),
  });
  const steps = [...signIn, ...flow.steps];

  const extra: Row[] = [
    ...mine
      .filter((a) => a !== app)
      .map((a) => ({
        id: a.client_id,
        name: a.client_name,
        what: a.client_id,
        action: { label: t("devc.open"), run: () => setPicked(a.client_id) },
      })),
    ...(canManage && app
      ? [
          {
            id: "new",
            name: server ? t("devc.login.new_key") : t("devc.login.new_app"),
            what: t("devc.login.new_sub"),
            action: { label: t("devc.login.start"), run: () => setPicked("new") },
          },
          ...(app.client_type === "confidential"
            ? [
                {
                  id: "rotate",
                  name: t("devc.login.rotate"),
                  what: t("devc.login.rotate_sub"),
                  action: {
                    label: t("devc.login.rotate_act"),
                    run: () =>
                      setSure({
                        title: t("devc.login.rotate_q"),
                        text: t("sso_clients.message.rotate_warning"),
                        yes: t("devc.login.rotate_act"),
                        run: () => api.rotateSSOClientSecret(app.client_id).then((r) => r.client_secret && setSecret(r.client_secret)),
                      }),
                  },
                },
              ]
            : []),
          ...(app.disabled
            ? []
            : [
                {
                  id: "off",
                  name: t("devc.login.off"),
                  what: t("devc.login.off_sub"),
                  action: { label: t("devc.login.off_act"), run: () => void flow.update({ disabled: true }) },
                },
              ]),
          {
            id: "revoke",
            name: t("sso_clients.audit.revoke_tokens"),
            what: t("devc.login.revoke_sub"),
            action: {
              label: t("devc.login.revoke_act"),
              run: () =>
                setSure({
                  title: t("devc.login.revoke_q"),
                  text: t("sso_clients.audit.revoke_warning"),
                  yes: t("devc.login.revoke_act"),
                  run: () => api.revokeSSOClientTokens(app.client_id).then(reload),
                }),
            },
          },
          {
            id: "delete",
            name: t("base.action.delete"),
            what: t("devc.login.delete_sub"),
            action: {
              label: t("base.action.delete"),
              run: () =>
                setSure({
                  title: t("devc.login.delete_q"),
                  text: t("sso_clients.message.delete_warning"),
                  yes: t("base.action.delete"),
                  run: () => api.deleteSSOClient(app.client_id).then(() => setPicked("")),
                }),
            },
          },
        ]
      : []),
  ];

  const done = flow.steps.map((s) => s.done);
  const at = !app ? 1 : !done.every(Boolean) ? (server ? 1 : 2) : app.last_used_at ? 3 : 2;
  const ep = data.ep;
  const endpoints = (
    ["issuer", "discovery", "authorization_endpoint", "token_endpoint", "userinfo_endpoint", "jwks_uri", "end_session_endpoint"] as const
  )
    .filter((k) => ep[k])
    .map((k) => [k, ep[k]] as [string, string]);

  return (
    <>
      <Mid>
        <MidHead title={t("devc.goal.login")} sub={t("devc.login.sub")} at={at} />
        <ToolRow
          tryIt={
            server
              ? undefined
              : {
                  label: t("devc.login.try"),
                  disabled: !app || !app.redirect_uris.length || app.disabled,
                  run: () => app && void tryLogin(ep, app),
                }
          }
        >
          <Segs
            label={t("devc.login.platform")}
            value={plat}
            onChange={setPlat}
            options={[
              ["web", t("devc.login.web")],
              ["mobile", t("devc.login.mobile")],
              ["server", t("devc.login.server")],
            ]}
          />
        </ToolRow>
        <Body
          code={
            <>
              {loginCode(plat, ep, app).map((c) => (
                <CodeCard key={c.title} title={c.title} code={c.code} />
              ))}
              <Card title={t("devc.login.addresses")}>
                <KV
                  rows={[
                    ...endpoints,
                    ...data.keys.map(
                      (k) =>
                        [k.active ? t("sso_clients.signing.active") : t("sso_clients.signing.retired"), `${k.kid} · ${k.algorithm}`] as [
                          string,
                          string,
                        ],
                    ),
                  ]}
                />
              </Card>
            </>
          }
          result={
            <>
              {!server && <LoginPreview chosen={flow.chosen} scopes={data.scopes} label={label} appName={app?.client_name} />}
              {app && (
                <Usage
                  app={app}
                  audit={data.audit}
                  canManage={canManage}
                  withdraw={(c) =>
                    setSure({
                      title: t("devc.login.withdraw_q"),
                      text: t("sso_clients.audit.withdraw_warning"),
                      yes: t("sso_clients.audit.withdraw"),
                      run: () => api.withdrawSSOClientConsent(c.client_id, c.user_id).then(reload),
                    })
                  }
                />
              )}
            </>
          }
        />
      </Mid>
      <StepPanel
        steps={steps}
        more={app && !server && canManage ? [flow.extraStep] : []}
        picked={step}
        extra={extra.length ? <MiniRows rows={extra} /> : null}
        ready={flow.ready}
      />
      {secret && <SecretPop title={t("devc.secret.title")} value={secret} onClose={() => setSecret("")} />}
      {sure && (
        <ConfirmationDialog
          open
          onOpenChange={(o) => !o && !sureBusy && setSure(null)}
          title={sure.title}
          description={sure.text}
          confirmLabel={sure.yes}
          confirmVariant="destructive"
          loading={sureBusy}
          onConfirm={async () => {
            setSureBusy(true);
            try {
              await sure.run();
              await d.reload();
              setSure(null);
            } finally {
              setSureBusy(false);
            }
          }}
        />
      )}
    </>
  );
}
