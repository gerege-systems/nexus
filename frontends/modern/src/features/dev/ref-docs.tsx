"use client";

/**
 * «Лавлах › API лавлах» (/dev/docs; was also /dev/oidc's reference): what an integrator looks up — the live OIDC
 * addresses, flows and lifetimes; the scopes as the consent screen words them, and the claims they bring; the e-ID
 * CA's states and SDKs; the errors. The segment picks the topic; a scope picked opens on the right with what a user
 * reads and which of the workspace's apps ask for it. The one button opens the documentation.
 */
import { useState, type ReactNode } from "react";
import { ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, type OAuth2Scope } from "@/shell/api";
import { useBrand } from "@/shared/brand-context";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useDev } from "@/features/dev/console-data";
import { Body, Card, CodeCard, KV, Mid, MidHead, Segs, ToolRow } from "@/features/dev/console-kit";
import { StepPanel } from "@/features/dev/step-panel";

type Topic = "oidc" | "scopes" | "eid" | "errors";
const FLOWS = ["authorization_code", "refresh_token", "client_credentials", "prompt"];
const TOKENS: [string, string][] = [
  ["code", "Authorization code"],
  ["access", "access_token (gat_…)"],
  ["id", "id_token"],
  ["refresh", "refresh_token (grt_…)"],
];
const CLAIMS: [string, string][] = [
  ["always", "iss, sub, aud, iat, exp, tenant_id"],
  ["slug", "tenant_slug"],
  ["auth_time", "auth_time"],
  ["nonce", "nonce"],
  ["email", "email, email_verified"],
  ["name", "name"],
  ["ge_id", "ge_id"],
  ["phone", "phone_number, phone_number_verified"],
  ["roles", "roles, platform_admin"],
];
const ERRORS: [string, string][] = [
  ["redirect", "invalid_request"],
  ["mismatch", "invalid_grant"],
  ["scope", "invalid_scope"],
  ["pkce", "invalid_request"],
  ["verifier", "invalid_grant"],
  ["used", "invalid_grant"],
  ["client", "invalid_client (401)"],
];

export default function RefDocs() {
  const { t, locale } = useI18n();
  const brand = useBrand();
  const d = useDev();
  const [topic, setTopic] = useState<Topic>("oidc");
  const [picked, setPicked] = useState("");
  const { data } = useResource<{ ep: Record<string, string>; scopes: OAuth2Scope[] }>(
    async () => ({
      ep: (await api.getSSOClientEndpoints().catch(() => ({}))) || {},
      scopes: (await api.getSSOClientScopes().catch(() => ({ scopes: [] as OAuth2Scope[] }))).scopes || [],
    }),
    { initial: { ep: {}, scopes: [] } },
  );
  const issuer = data.ep.issuer || "<issuer>";
  const describe = (s: OAuth2Scope) => (locale === "mn" ? s.description_mn : s.description) || s.name;
  const scope = data.scopes.find((s) => s.name === picked);
  const users = scope ? d.apps.filter((a) => a.scopes.includes(scope.name)) : [];
  const sdks: [string, string][] = [
    ["iOS SDK (Swift)", "https://gitlab.gerege.mn/products/nexus-line/ca-gerege-mn/-/tree/main/ios/ios-sdk"],
    ["Android SDK (Kotlin)", "https://gitlab.gerege.mn/products/nexus-line/ca-gerege-mn/-/tree/main/android/android-sdk"],
    [`${brand.eid.caName} API (v3)`, `https://${brand.eid.host}/.well-known/eid`],
    ["Gerege wallet (iOS / Android)", "https://gitlab.gerege.mn/products/nexus-line/gerege-eid-mobile"],
    ["Gerege desktop", "https://gitlab.gerege.mn/products/nexus-line/gerege-eid-desktop"],
  ];
  const link = (href: string, text: string) => (
    <a href={href} className="break-all text-primary hover:underline">
      {text}
    </a>
  );

  const content: Record<Topic, ReactNode> = {
    oidc: (
      <>
        <Card title={t("devc.ref.endpoints")}>
          <KV
            rows={Object.entries(data.ep).map(([k, v]) => [
              k,
              <span key={k} className="font-mono text-[length:var(--t-12)]">
                {v}
              </span>,
            ])}
          />
          {!Object.keys(data.ep).length && (
            <p className="m-0 text-[length:var(--t-14)] text-muted-foreground">{t("developer.docs.empty")}</p>
          )}
        </Card>
        <Card title={t("devc.ref.flows")}>
          <KV rows={FLOWS.map((f) => [f, t(`devc.ref.flow.${f}`)])} />
        </Card>
        <Card title={t("devc.ref.tokens")}>
          <KV rows={TOKENS.map(([k, label]) => [label, t(`devc.ref.token.${k}`)])} />
        </Card>
      </>
    ),
    scopes: (
      <>
        <Card title={`${t("devc.ref.scopes")} · ${data.scopes.length}`}>
          <ul className="m-0 flex list-none flex-col p-0">
            {data.scopes.map((s) => (
              <li key={s.name}>
                <button
                  type="button"
                  aria-current={picked === s.name || undefined}
                  onClick={() => setPicked(s.name)}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-3 rounded-[var(--r-btn)] px-2 text-start outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    picked === s.name && "bg-muted",
                  )}
                >
                  <ListChecks aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b className="font-mono text-[length:var(--t-14)]">{s.name}</b>
                    <small className="text-[length:var(--t-12)] text-muted-foreground">{describe(s)}</small>
                  </span>
                  {s.sensitive && (
                    <em className="text-[length:var(--t-12)] font-extrabold text-[var(--c-orange)] not-italic">
                      {t("devc.login.sensitive")}
                    </em>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card title={t("devc.ref.claims")}>
          <KV rows={CLAIMS.map(([k, label]) => [label, t(`devc.ref.claim.${k}`)])} />
        </Card>
      </>
    ),
    eid: (
      <>
        <Card title={t("devc.ref.ca_states")}>
          <KV
            rows={["PENDING", "APPROVED", "REJECTED", "who", "receive"].map((k) => [
              k === "who" || k === "receive" ? t(`devc.ref.ca.${k}_k`) : k,
              t(`devc.ref.ca.${k}`),
            ])}
          />
        </Card>
        <Card title="SDK">
          <KV rows={sdks.map(([label, url]) => [label, link(url, url)])} />
        </Card>
      </>
    ),
    errors: (
      <Card title={t("devc.ref.errors")}>
        <p className="m-0 mb-3 text-[length:var(--t-14)] text-muted-foreground">{t("devc.ref.errors_lead")}</p>
        <KV rows={ERRORS.map(([k, code]) => [code, t(`devc.ref.err.${k}`)])} />
      </Card>
    ),
  };
  const codes: Record<Topic, { title: string; code: string }> = {
    oidc: { title: "discovery", code: `curl ${data.ep.discovery || `${issuer}/.well-known/openid-configuration`}` },
    scopes: {
      title: "userinfo",
      code: `curl ${data.ep.userinfo_endpoint || `${issuer}/oauth2/userinfo`} \\\n  -H "Authorization: Bearer gat_…"`,
    },
    eid: { title: `https://${brand.eid.host}`, code: `curl https://${brand.eid.host}/.well-known/eid` },
    errors: {
      title: "RP-initiated logout",
      code: `GET ${data.ep.end_session_endpoint || `${issuer}/oauth2/logout`}\n  ?id_token_hint=eyJhbGciOiJSUzI1NiIs…\n  &post_logout_redirect_uri=https%3A%2F%2Fapp.example.mn%2F\n  &state=xyz`,
    },
  };

  return (
    <>
      <Mid>
        <MidHead title={t("devc.ref.api")} sub={t("devc.ref.sub", { issuer })} />
        <ToolRow
          tryIt={
            brand.docsUrl
              ? { label: t("developer.docs.open_guides"), run: () => void window.open(brand.docsUrl, "_blank", "noopener") }
              : undefined
          }
        >
          <Segs
            label={t("devc.ref.topic")}
            value={topic}
            onChange={setTopic}
            options={[
              ["oidc", "OIDC"],
              ["scopes", "Scope"],
              ["eid", brand.eid.name],
              ["errors", t("devc.ref.errors")],
            ]}
          />
        </ToolRow>
        <Body code={<CodeCard title={codes[topic].title} code={codes[topic].code} />} result={content[topic]} />
      </Mid>
      <StepPanel
        title={t("devc.refs")}
        steps={[]}
        ready={
          scope
            ? {
                now: t("devc.ref.picked"),
                title: scope.name,
                text: `${t("sso_clients.scopes.used_by")}: ${users.map((a) => a.client_name).join(", ") || t("sso_clients.scopes.unused")}`,
                body: (
                  <p className="m-0 rounded-[var(--r-btn)] border border-line bg-surface p-3 text-[length:var(--t-14)]">
                    {t("devc.login.consent_head", { app: users[0]?.client_name ?? t("devc.login.your_app") })}
                    <br />✓ {describe(scope)}
                    {scope.sensitive ? ` · ${t("devc.login.sensitive")}` : ""}
                  </p>
                ),
                act: { label: t("devc.read_docs"), note: t("devc.ref.docs_note"), run: () => window.location.assign(d.docs) },
              }
            : {
                now: t("devc.refs"),
                title: t("devc.ref.side_title"),
                text: t("devc.ref.side_text"),
                act: { label: t("devc.read_docs"), note: t("devc.ref.docs_note"), run: () => window.location.assign(d.docs) },
              }
        }
      />
    </>
  );
}
