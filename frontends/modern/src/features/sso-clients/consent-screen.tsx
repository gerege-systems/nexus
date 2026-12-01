"use client";

/**
 * OAuth2 consent screen.
 *
 * /oauth2/auth on the API bounces the browser here when a client asks for
 * scopes the user has not granted it yet. This page only renders and collects
 * an answer: the query string is handed straight back to the API, which
 * re-validates every parameter against the client registration. Nothing the
 * user could edit in the address bar can widen what is being granted.
 */

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { IdCard, KeyRound, LayoutGrid, Mail, Phone, RefreshCw, ShieldCheck, UserRound, Users, type LucideIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/spinner";
import LanguageSwitcher from "@/shell/language-switcher";
import { api, type ConsentPrompt } from "@/shell/api";
import { describeError, isUnauthorized } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";

const SCOPE_ICONS: Record<string, LucideIcon> = {
  openid: ShieldCheck,
  profile: IdCard,
  email: Mail,
  phone: Phone,
  offline_access: RefreshCw,
  roles: Users,
};

/** Fills `{host}` in a translated sentence with a node, so the host can be styled. */
function withHost(sentence: string, host: ReactNode) {
  const [before, after = ""] = sentence.split("{host}");
  return (
    <>
      {before}
      {host}
      {after}
    </>
  );
}

function hostOf(uri: string) {
  try {
    return new URL(uri).host;
  } catch {
    return uri;
  }
}

export default function ConsentScreen() {
  const { t, locale } = useI18n();
  const brand = useBrand();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"allow" | "deny" | null>(null);
  const { data: prompt, loading } = useResource<ConsentPrompt | null>(
    async () => {
      const search = window.location.search.replace(/^\?/, "");
      setQuery(search);
      return api.getConsentPrompt(search);
    },
    {
      initial: null,
      onError: (err) => {
        // A rejected session means sign in first, then come back to this exact
        // request — the authorization parameters have to survive the detour.
        // Read from the status, not the sentence: the sentence is translated,
        // and in Mongolian it matched nothing.
        if (isUnauthorized(err)) {
          const search = window.location.search.replace(/^\?/, "");
          window.location.assign(`/login?next=${encodeURIComponent(`/oauth/consent?${search}`)}`);
          return;
        }
        setError(describeError(err, t, t("oauth.consent.invalid")));
      },
    },
  );

  async function decide(approved: boolean) {
    setBusy(approved ? "allow" : "deny");
    setError("");
    try {
      const { redirect_to } = await api.decideConsent(query, approved);
      // A full navigation, not a router push: the destination belongs to the
      // relying party, not to this app.
      window.location.assign(redirect_to);
    } catch (err) {
      setError(describeError(err, t, t("oauth.consent.invalid")));
      setBusy(null);
    }
  }

  const describe = (scope: { description: string; description_mn: string }) => (locale === "mn" ? scope.description_mn : scope.description);

  // Signing in as somebody else means leaving this session, then coming back
  // to this exact request once signed in.
  async function switchAccount() {
    try {
      await api.logout();
    } catch {}
    window.location.assign(`/login?next=${encodeURIComponent(`/oauth/consent?${query}`)}`);
  }

  const title = (scope: { name: string; title?: string; title_mn?: string }) =>
    (locale === "mn" ? scope.title_mn : scope.title) || scope.name;
  const host = prompt ? hostOf(prompt.redirect_uri) : "";

  return (
    <main className="min-h-dvh bg-surface-2 text-foreground flex flex-col">
      <header className="flex items-center justify-between gap-4 flex-wrap px-5 sm:px-8 py-5">
        <Link href="/" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-foreground">
          <img src={brand.logoUrl} alt="" className="w-8 h-8 rounded-full" />
          <span>{brand.name}</span>
        </Link>
        <LanguageSwitcher />
      </header>

      <div className="flex-1 flex flex-col items-center justify-center gap-5 px-4 pt-4 pb-10">
        <section
          aria-labelledby="consent-title"
          className="w-full max-w-[480px] bg-surface border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(15,21,53,0.04),0_12px_32px_rgba(15,21,53,0.06)]"
        >
          {loading ? (
            <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
              <Spinner size="md" label={t("oauth.consent.loading")} /> {t("oauth.consent.loading")}
            </div>
          ) : !prompt ? (
            <ErrorState
              variant="generic"
              headingLevel={1}
              title={t("oauth.consent.invalid")}
              description={error || undefined}
              className="border-0 rounded-none"
            />
          ) : (
            <>
              <div className="px-6 sm:px-8 pt-8 pb-6 flex flex-col items-center gap-5 text-center">
                <div aria-hidden="true" className="flex items-center gap-3">
                  {prompt.logo_uri ? (
                    <img src={prompt.logo_uri} alt="" className="w-[52px] h-[52px] rounded-[14px] object-cover border border-line" />
                  ) : (
                    <div className="w-[52px] h-[52px] rounded-[14px] bg-accent-soft border border-line text-accent grid place-content-center">
                      <LayoutGrid className="w-[26px] h-[26px]" strokeWidth={1.8} />
                    </div>
                  )}
                  <svg
                    width="44"
                    height="12"
                    viewBox="0 0 44 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-subtle"
                  >
                    <path d="M2 6h2M9 6h2M16 6h2M23 6h2M30 6h10M36 2l4 4-4 4" />
                  </svg>
                  <div className="w-[52px] h-[52px] rounded-[14px] bg-accent text-on-accent grid place-content-center">
                    <ShieldCheck className="w-[26px] h-[26px]" strokeWidth={1.8} />
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <h1 id="consent-title" className="text-[22px] leading-tight font-bold tracking-tight">
                    {t("oauth.consent.title", { app: prompt.client_name })}
                  </h1>
                  <p className="text-[15px] leading-relaxed text-muted text-balance">
                    {withHost(t("oauth.consent.lede"), <strong className="font-semibold text-foreground">{host}</strong>)}
                  </p>
                  {/* The name and logo above are the client's own claim when it registered itself. */}
                  {prompt.dynamically_registered && (
                    <p className="text-[13px] leading-relaxed text-muted text-balance">
                      <Badge variant="outline" tone="warning" className="me-2">
                        {t("oauth.consent.unverified")}
                      </Badge>
                      {t("oauth.consent.unverified_note")}
                    </p>
                  )}
                </div>
              </div>

              {(prompt.user_name || prompt.user_email) && (
                <div className="mx-6 sm:mx-8 px-3.5 py-2.5 bg-surface-2 rounded-[14px] flex items-center gap-3">
                  <div
                    aria-hidden="true"
                    className="flex-none w-9 h-9 rounded-full bg-surface border border-line text-accent grid place-content-center"
                  >
                    <UserRound className="w-[18px] h-[18px]" strokeWidth={1.8} />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5 text-left">
                    <span className="text-sm font-semibold break-words">{prompt.user_name || prompt.user_email}</span>
                    {prompt.user_name && prompt.user_email && (
                      <span className="text-[13px] text-muted break-words">{prompt.user_email}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={switchAccount}
                    className="flex-none text-[13px] font-semibold text-accent hover:underline px-1 py-3"
                  >
                    {t("oauth.consent.switch")}
                  </button>
                </div>
              )}

              <div className="px-6 sm:px-8 pt-6 pb-2 flex flex-col gap-3.5">
                <h2 className="text-[13px] font-semibold text-muted">{t("oauth.consent.will_be_able")}</h2>
                <ul className="flex flex-col gap-px bg-line border border-line rounded-[14px] overflow-hidden">
                  {prompt.scopes.map((scope) => {
                    const Icon = SCOPE_ICONS[scope.name] ?? KeyRound;
                    const known = (prompt.already_granted ?? []).includes(scope.name);
                    return (
                      <li key={scope.name} className="flex items-center gap-3 px-3.5 py-3 bg-surface">
                        <span aria-hidden="true" className="flex-none p-2 rounded-[10px] bg-accent-soft text-accent">
                          <Icon className="w-5 h-5" strokeWidth={1.8} />
                        </span>
                        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                          <span className="text-sm font-semibold">
                            {title(scope)}
                            {scope.sensitive && (
                              <Badge variant="outline" tone="warning" className="ms-2">
                                {t("oauth.consent.sensitive")}
                              </Badge>
                            )}
                          </span>
                          <span className="text-[13px] leading-normal text-muted">
                            {describe(scope)}
                            {known && <> · {t("oauth.consent.already_granted")}</>}
                          </span>
                        </div>
                        <code className="flex-none font-mono text-xs text-muted bg-surface-2 px-2 py-0.5 rounded-md">{scope.name}</code>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="px-6 sm:px-8 pt-5 pb-7 flex flex-col gap-4">
                {error && (
                  <Alert variant="danger" live>
                    {error}
                  </Alert>
                )}
                <div className="flex gap-3 flex-wrap">
                  <Button variant="outline" size="lg" className="flex-[1_1_140px]" onClick={() => decide(false)} disabled={busy !== null}>
                    {t("oauth.consent.deny")}
                  </Button>
                  <Button
                    size="lg"
                    className="flex-[1_1_140px]"
                    onClick={() => decide(true)}
                    disabled={busy === "deny"}
                    loading={busy === "allow"}
                  >
                    {t("oauth.consent.allow")}
                  </Button>
                </div>
                <p className="text-[13px] leading-relaxed text-muted text-center text-balance">
                  {withHost(
                    t("oauth.consent.redirect_note"),
                    <span className="font-mono text-xs text-foreground whitespace-nowrap">{host}</span>,
                  )}
                </p>
              </div>
            </>
          )}
        </section>

        <nav aria-label={brand.name} className="flex gap-5 flex-wrap justify-center text-[13px]">
          {(
            [
              ["/privacy", "oauth.consent.privacy"],
              ["/terms", "oauth.consent.terms"],
              ["/docs", "oauth.consent.help"],
            ] as const
          ).map(([href, key]) => (
            <Link key={href} href={href} className="px-1 py-3 text-muted hover:text-foreground">
              {t(key)}
            </Link>
          ))}
        </nav>
      </div>
    </main>
  );
}
