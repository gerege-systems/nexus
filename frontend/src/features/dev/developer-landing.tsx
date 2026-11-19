"use client";

import { EidButtonFace } from "@/shared/eid-button";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

import UserSignIn from "@/features/auth/user-sign-in";

import { BrandAccent } from "@/shared/brand-accent";
import LanguageSwitcher from "@/shell/language-switcher";
import { Glyph, I, Icon, Tick, useSay, type Tone } from "@/shared/landing-kit";
import { api } from "@/shell/api";
import { useBrand } from "@/shared/brand-context";

/**
 * Sends the visitor to sign in and back to `next`. Where "sign in" is depends
 * on the deployment, and the login screen's own rule is reused rather than
 * restated: `/auth/sso/config` says whether identity belongs to a provider. On
 * developer.* it does — the platform is its own OIDC provider and this site is
 * one of its clients — so the browser goes straight to the flow's start. A
 * distribution that is its own identity has no provider to start at, and signs
 * people in on this host's own /login. A failed config read is treated as "no
 * provider": /login copes with either case itself.
 */
export function signIn(next: string) {
  const back = encodeURIComponent(next || "/dev");
  api
    .ssoConfig()
    .then((sso) => (sso.enabled && sso.start_url ? `${sso.start_url}?next=${back}` : `/login?next=${back}`))
    .catch(() => `/login?next=${back}`)
    .then((target) => window.location.assign(target));
}

/**
 * The developer site's front door (developer.*), in the monitoring door's
 * vocabulary (src/features/monitor/MonitorLanding): what a developer does here,
 * and the way in at its foot. Every view named is a screen of this site
 * (src/features/dev/DeveloperConsole).
 */
export default function DeveloperLanding({ next }: { next: string }) {
  const say = useSay();
  const brand = useBrand();
  const ca = brand.eid.caName;
  const host = typeof window === "undefined" ? "" : window.location.host;
  // A developer is a user, and signs in as one: on a deployment that signs
  // people in itself, "Sign in" opens the home page's sign-in widget right
  // here. A federated one (developer.*) signs in with the provider's — the
  // home site's — login (signIn()); so does a click before the config is read.
  // An unreadable config counts as local, as in signIn().
  const [local, setLocal] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api
      .ssoConfig()
      .then(
        // Local unless this deployment signs people in somewhere else (an SSO client).
        (sso) => !(sso.enabled && sso.local_login === false),
        () => true,
      )
      .then(setLocal);
  }, []);
  const go = () => (local ? setOpen(true) : signIn(next));

  const views: { tone: Tone; icon: string; path: string; title: string; text: string }[] = [
    {
      tone: "blue",
      icon: I.key,
      path: "/dev/apps",
      title: say("Миний аппууд", "My apps"),
      text: say(
        `«${brand.name}-ээр нэвтрэх» OAuth2 клиентээ бүртгэж, client_id ба нууцаа авна.`,
        `Register your “Sign in with ${brand.name}” OAuth2 clients and get their client_id and secret.`,
      ),
    },
    {
      tone: "violet",
      icon: I.link,
      path: "/dev/apps/redirects",
      title: say("Буцах хаягууд", "Redirect URIs"),
      text: say(
        "Нэвтэрсний дараа хэрэглэгч буцах хаягууд — зөвхөн бүртгэсэн нь зөвшөөрөгдөнө.",
        "Where a user returns after signing in — only the ones registered are accepted.",
      ),
    },
    {
      tone: "teal",
      icon: I.eye,
      path: "/dev/apps/scopes",
      title: say("Хамрах хүрээ", "Scopes"),
      text: say("Апп тань хэрэглэгчээс юуг асуухыг сонгоно.", "Choose what your app asks the user for."),
    },
    {
      tone: "amber",
      icon: I.shield,
      path: "/dev/apps/signing-keys",
      title: say("Гарын үсгийн түлхүүр", "Signing keys"),
      text: say("id_token-ийг шалгах нийтийн түлхүүрүүд.", "The public keys that verify an id_token."),
    },
    {
      tone: "sky",
      icon: I.pulse,
      path: "/dev/apps/audit",
      title: say("Хэрэглээ", "Activity"),
      text: say("Аппаараа хэн, хэзээ нэвтэрснийг харна.", "Who signed in through your app, and when."),
    },
    {
      tone: "eid",
      icon: I.fingerprint,
      path: "/dev/ca",
      title: ca,
      text: say(
        `Иргэнийг ${brand.eid.name}-ээр баталгаажуулах (AUTH) эсвэл гарын үсэг зуруулах (SIGN) бол итгэмжлэгдсэн тал болох өргөдөл.`,
        `To authenticate citizens with ${brand.eid.name} (AUTH) or collect their signatures (SIGN), apply to become a relying party.`,
      ),
    },
  ];
  const steps: [Tone, string, string][] = [
    ["blue", "1", say("Апп бүртгэх → client_id", "Register an app → client_id")],
    ["violet", "2", say("Буцах хаяг нэмэх", "Add a redirect URI")],
    ["teal", "3", say("Хамрах хүрээ сонгох", "Choose the scopes")],
    ["amber", "4", say("Нэвтрэх товч тавих", "Put the sign-in button in")],
  ];

  const eyebrow = "text-xs font-semibold uppercase tracking-[.06em] text-subtle";
  const h2 = "mt-1.5 mb-1 text-[1.75rem] font-bold tracking-tight text-foreground";
  const primary =
    "inline-flex h-13 items-center gap-2.5 rounded-xl bg-accent px-6 text-base font-semibold text-on-accent hover:bg-accent-hover";
  const secondary =
    "inline-flex h-13 items-center rounded-xl border border-line-strong bg-surface px-6 text-base font-semibold text-foreground hover:bg-surface-hover";

  return (
    <BrandAccent className="lx bg-background text-foreground">
      <div id="top">
        <div className="bg-linear-to-b from-accent-soft to-background px-4 pt-[18px] pb-14 sm:px-6">
          <div className="mx-auto max-w-[1240px]">
            <header className="flex min-h-16 flex-wrap items-center gap-x-5 gap-y-2.5 rounded-[20px] border border-line bg-surface py-2.5 pr-3 pl-4 shadow-[0_10px_30px_-22px_var(--accent)]">
              <a href="#top" className="flex min-w-0 items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={brand.logoUrl} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full" />
                <span className="truncate text-xl font-bold tracking-tight text-accent">{brand.name}</span>
              </a>
              <span className="rounded-full border border-accent-border bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
                {say("Хөгжүүлэгч", "Developers")}
              </span>
              <nav
                className="order-last flex w-full flex-wrap justify-center gap-1 md:order-none md:w-auto md:flex-1"
                aria-label={say("Үндсэн цэс", "Main menu")}
              >
                {[
                  ["#views", say("Юу хийх", "What you do")],
                  ["#flow", say("Нэгтгэл", "Integrate")],
                  ["/dev/docs", say("Баримт бичиг", "Docs")],
                ].map(([href, label]) => (
                  <a
                    key={href}
                    href={href}
                    className="flex h-11 items-center rounded-xl px-3.5 text-[15px] font-medium hover:bg-surface-hover"
                  >
                    {label}
                  </a>
                ))}
              </nav>
              <div className="ml-auto flex items-center gap-2.5 md:ml-0">
                <span className="lx-lang">
                  <LanguageSwitcher />
                </span>
                <button
                  type="button"
                  onClick={go}
                  className="inline-flex h-11 items-center gap-2.5 rounded-xl bg-accent px-4 text-sm font-semibold whitespace-nowrap text-on-accent hover:bg-accent-hover"
                >
                  <EidButtonFace label={say("Нэвтрэх", "Sign in")} />
                </button>
                {local ? <UserSignIn open={open} onOpenChange={setOpen} next={next || "/dev"} /> : null}
              </div>
            </header>

            <section className="flex flex-wrap items-center gap-x-14 gap-y-9 pt-13" aria-labelledby="dev-hero-title">
              <div className="min-w-0 flex-[1_1_460px]">
                <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-accent-border bg-surface py-1.5 pr-3.5 pl-1.5 text-[13px] font-semibold text-accent">
                  <span
                    className="t-amber grid size-7 shrink-0 place-items-center rounded-full bg-[var(--fg)] text-foreground"
                    aria-hidden="true"
                  >
                    <Glyph d={I.code} size={15} width={2.2} />
                  </span>
                  <span className="truncate">
                    {host ? `${host} · ` : ""}
                    {say("Хөгжүүлэгчийн төв", "Developer centre")}
                  </span>
                </span>
                <h1
                  id="dev-hero-title"
                  className="mt-5 text-[2.5rem] leading-[1.08] font-bold tracking-tight text-foreground sm:text-[3.625rem]"
                >
                  {brand.name} —
                  <br />
                  <span className="text-accent">{say("танай апп дотор.", "inside your app.")}</span>
                </h1>
                <p className="mt-5 max-w-[540px] text-lg leading-relaxed text-muted">
                  {say(
                    `OAuth2 / OpenID Connect клиентээ бүртгэж, буцах хаяг, хамрах хүрээ, түлхүүрээ удирдана; ${ca}-д итгэмжлэгдсэн тал болох өргөдлөө өгнө.`,
                    `Register your OAuth2 / OpenID Connect clients and manage their redirect URIs, scopes and keys; apply to the ${ca} to become a relying party.`,
                  )}
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <button type="button" onClick={go} className={primary}>
                    {say("Нэвтрэх", "Sign in")} <ArrowRight aria-hidden="true" size={16} />
                  </button>
                  <a href="#views" className={secondary}>
                    {say("Юу хийх вэ", "What you do")}
                  </a>
                </div>
                <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2.5 text-sm font-medium">
                  {[
                    "OAuth2 · OIDC",
                    say(`${brand.eid.name}-ээр нэвтэрнэ`, `Sign in with ${brand.eid.name}`),
                    say("Хэрэглээ нүдэн дээр", "Activity in view"),
                  ].map((text) => (
                    <li key={text} className="flex items-center gap-2">
                      <Tick tone="blue" />
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
              <DeveloperMock />
            </section>
          </div>
        </div>

        <main className="mx-auto max-w-[1240px] px-4 pt-2 pb-14 sm:px-6">
          <section id="views" aria-labelledby="dev-views-title">
            <div className={eyebrow}>{say("Юу хийх вэ", "What you do")}</div>
            <h2 className={h2} id="dev-views-title">
              {say("Нэг газар — ", "One place, ")}
              <span className="text-accent">{say("бүх нэгтгэл", "every integration")}</span>
            </h2>
            <p className="mb-4.5 text-[15px] text-subtle">
              {say(
                "Апп, буцах хаяг, хамрах хүрээ, түлхүүр, хэрэглээ, CA өргөдөл — өөрийн дансаар.",
                "Apps, redirect URIs, scopes, keys, activity and the CA application — under your own account.",
              )}
            </p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-3.5">
              {views.map((view) => (
                <div
                  key={view.path}
                  className="flex min-h-[150px] flex-col items-start gap-2 rounded-[18px] border border-line bg-surface p-4.5"
                >
                  <Icon tone={view.tone}>
                    <Glyph d={view.icon} size={22} width={1.9} />
                  </Icon>
                  <b className="text-[17px] font-bold">{view.title}</b>
                  <span className="text-sm leading-normal text-subtle">{view.text}</span>
                  <span className="mt-auto font-mono text-xs font-medium text-accent">{view.path}</span>
                </div>
              ))}
            </div>
          </section>

          <section id="flow" className="mt-11" aria-labelledby="dev-flow-title">
            <div className={eyebrow}>{say("Нэгтгэл", "Integrate")}</div>
            <h2 className={h2} id="dev-flow-title">
              {say("Дөрвөн алхам — ", "Four steps, ")}
              <span className="text-accent">{say("нэвтрэх товч", "a sign-in button")}</span>
            </h2>
            <p className="mb-4.5 text-[15px] text-subtle">
              {say(
                "Хэрэглэгч таны апп дээр нууц үг үүсгэхгүй: тэр өөрийн дансаар нэвтэрч, та id_token авна.",
                "Your users make no new password: they sign in with the account they have, and you get an id_token.",
              )}
            </p>
            <div className="flex flex-wrap gap-3.5">
              <div className="min-w-0 flex-[1_1_320px] rounded-[18px] border border-line bg-surface p-4.5">
                {steps.map(([tone, n, text]) => (
                  <div key={n} className="flex min-h-12 items-center gap-3 border-b border-line">
                    <span
                      className={`t-${tone} grid size-7 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[13px] font-bold text-[var(--ink)]`}
                    >
                      {n}
                    </span>
                    <span className="text-[15px] font-semibold">{text}</span>
                  </div>
                ))}
                <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[13px] font-semibold">
                  <span className="rounded-[10px] border border-line-strong px-3 py-1.5">{say("Таны апп", "Your app")}</span>
                  <span className="text-subtle">→</span>
                  <span className="rounded-[10px] border border-accent-border bg-accent-soft px-3 py-1.5 text-accent">{brand.name}</span>
                  <span className="text-subtle">→</span>
                  <span className="t-amber rounded-[10px] border border-[var(--line)] bg-[var(--soft)] px-3 py-1.5 text-[var(--ink)]">
                    {say("хэрэглэгч буцаж ирнэ — id_token-той", "the user comes back — with an id_token")}
                  </span>
                </div>
              </div>
              <div className="min-w-0 flex-[2_1_520px] overflow-hidden rounded-[18px] border border-line bg-surface">
                <div className="border-b border-line px-4 py-3 text-[13px] font-semibold">
                  {say(`${brand.name}-ээр нэвтрэх`, `Sign in with ${brand.name}`)}
                </div>
                <pre className="m-0 min-h-[170px] bg-background p-4 font-mono text-[13px] leading-[1.7] font-medium [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {OIDC_EXAMPLE}
                </pre>
              </div>
            </div>
          </section>

          <section
            id="signin"
            className="mt-11 flex flex-wrap items-center gap-x-7 gap-y-4 rounded-[22px] border border-accent-border bg-accent-soft p-7"
            aria-labelledby="dev-signin-title"
          >
            <div className="min-w-0 flex-[1_1_360px]">
              <div className={`${eyebrow} text-accent`}>{say("Хөгжүүлэгчдэд", "For developers")}</div>
              <h2 className={h2} id="dev-signin-title">
                {say("Холбож эхлэх үү?", "Ready to connect?")}
              </h2>
              <p className="text-[15px] leading-normal text-muted">
                {say(
                  `${brand.name}-ийн дансаараа нэвтэрнэ. Анх ирэхэд хөгжүүлэгчийн модуль таны ажлын талбарт өөрөө суулгагдана.`,
                  `Sign in with your ${brand.name} account. The first time, the developer module installs itself in your workspace.`,
                )}
              </p>
            </div>
            <button type="button" onClick={go} className={primary}>
              {say("Нэвтрэх", "Sign in")} <ArrowRight aria-hidden="true" size={16} />
            </button>
            <a href="/dev/docs" className={`${secondary} border-accent-border text-accent`}>
              {say("Баримт бичиг", "Docs")}
            </a>
          </section>

          <footer className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-5 text-[13px] text-subtle">
            <span className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logoUrl} alt="" width={32} height={32} className="size-8 rounded-full" />
              <span>
                © 2026 Gerege Systems LLC · {brand.name} {say("Хөгжүүлэгч", "Developers")}
              </span>
            </span>
            {host ? <span className="flex-[1_1_200px] text-right font-mono">{host}</span> : null}
          </footer>
        </main>
      </div>
    </BrandAccent>
  );
}

/** The sign-in request an app sends, as the docs give it. Illustrative. */
const OIDC_EXAMPLE = `GET <issuer>/oauth2/auth
  ?client_id=<client_id>
  &redirect_uri=https://shop.example.mn/callback
  &response_type=code
  &scope=openid%20profile
  &code_challenge=<S256>&code_challenge_method=S256`;

/** The site itself, drawn: the apps table. Decorative. */
function DeveloperMock() {
  const say = useSay();
  const rows: [string, string, Tone][] = [
    ["shop.example.mn", say("Идэвхтэй", "Active"), "blue"],
    ["crm.example.mn", say("Идэвхтэй", "Active"), "blue"],
    ["app.example.mn", say("Тест", "Test"), "amber"],
  ];
  const tiles: [Tone, string, string][] = [
    ["blue", say("OAuth2 клиент", "OAuth2 clients"), "3"],
    ["violet", say("Буцах хаяг", "Redirect URIs"), "5"],
    ["amber", say("Нэвтрэлт · 24ц", "Sign-ins · 24h"), "1,284"],
  ];
  return (
    <div
      className="min-w-0 max-w-[620px] flex-[1_1_480px] rounded-[22px] border border-line bg-surface p-4 shadow-[0_28px_60px_-36px_var(--accent)] sm:p-5"
      aria-hidden="true"
    >
      <div className="flex items-center gap-2">
        <b className="flex-1 text-[17px] font-bold">{say("Миний аппууд", "My apps")}</b>
        <span className="flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
          <i className="size-[7px] rounded-full bg-accent" />
          OIDC
        </span>
      </div>
      <div className="mt-3.5 grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2.5">
        {tiles.map(([tone, label, value]) => (
          <div key={label} className={`t-${tone} rounded-[14px] bg-[var(--soft)] px-3.5 py-3`}>
            <div className="text-xs text-muted">{label}</div>
            <div className="text-2xl leading-[1.3] font-bold text-[var(--ink)]">{value}</div>
          </div>
        ))}
      </div>
      <div className="mt-3.5 overflow-hidden rounded-[14px] border border-line">
        <div className="grid grid-cols-[2fr_1fr_1.4fr] gap-3 border-b border-line bg-background px-3.5 py-2.5 text-[11px] font-semibold tracking-[.06em] text-subtle uppercase">
          <span>client</span>
          <span>{say("Төлөв", "State")}</span>
          <span>scopes</span>
        </div>
        {rows.map(([name, state, tone]) => (
          <div
            key={name}
            className="grid min-h-12 grid-cols-[2fr_1fr_1.4fr] items-center gap-3 border-b border-line px-3.5 py-1.5 last:border-b-0"
          >
            <span className="truncate font-mono text-[13px] font-semibold">{name}</span>
            <span className="flex">
              <span className={`t-${tone} rounded-full bg-[var(--soft)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]`}>{state}</span>
            </span>
            <span className="font-mono text-xs font-medium text-muted">openid · profile</span>
          </div>
        ))}
      </div>
    </div>
  );
}
