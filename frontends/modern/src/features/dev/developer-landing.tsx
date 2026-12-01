"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Glyph, I, Icon, Tick, useSay, type Tone } from "@/shared/landing-kit";
import { useBrand } from "@/shared/brand-context";
import DeveloperSite, { CardGrid, DocLink, MainAction, Section, primaryButton, secondaryButton } from "@/features/dev/developer-site";

/**
 * The developer site's front door (developer.*, "/" for a stranger): who it is
 * for, the screens behind sign-in, the four steps of a sign-in button, and a
 * card per guide page — the site's own pages (developer-site.tsx) and, for
 * everything in depth, the docs site.
 */
export default function DeveloperLanding({ next, docsBase }: { next: string; docsBase: string }) {
  const say = useSay();
  const brand = useBrand();
  const ca = brand.eid.caName;
  const host = typeof window === "undefined" ? "" : window.location.host;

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

  return (
    <DeveloperSite current="home" docsBase={docsBase} signedIn={false} next={next}>
      <div>
        <div className="bg-linear-to-b from-accent-soft to-background px-4 pb-14 sm:px-6">
          <div className="mx-auto max-w-[1240px]">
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
                  <MainAction />
                  <Link href="/dev/start" className={secondaryButton}>
                    {say("5 минутад холбох", "Connect in 5 minutes")}
                  </Link>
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
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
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

          <section id="guides" className="mt-11" aria-labelledby="dev-guides-title">
            <div className={eyebrow}>{say("Заавар", "Guides")}</div>
            <h2 className={h2} id="dev-guides-title">
              {say("Хаанаас эхлэх вэ — ", "Where to start — ")}
              <span className="text-accent">{say("дөрвөн заавар", "four guides")}</span>
            </h2>
            <p className="mb-4.5 text-[15px] text-subtle">
              {say(
                "Нэвтрэлгүй уншина. Гүнзгий баримт бүр docs сайтад — заавар бүр тийш нь заана.",
                "Readable without signing in. Every in-depth document lives on the docs site, and each guide points there.",
              )}
            </p>
            <CardGrid
              items={[
                {
                  tone: "blue",
                  icon: I.arrow,
                  title: say("Эхлэх", "Quickstart"),
                  text: say(
                    "Апп бүртгэхээс эхний нэвтрэлт хүртэл — дөрвөн алхам, код.",
                    "From registering an app to the first sign-in — four steps and the code.",
                  ),
                  href: "/dev/start",
                  tag: "/dev/start",
                },
                {
                  tone: "violet",
                  icon: I.key,
                  title: "OAuth2 · OIDC",
                  text: say(
                    "Урсгал, endpoint, scope, token, түлхүүр — лавлах.",
                    "Flow, endpoints, scopes, tokens and keys — the reference.",
                  ),
                  href: "/dev/oidc",
                  tag: "/dev/oidc",
                },
                {
                  tone: "eid",
                  icon: I.fingerprint,
                  title: brand.eid.name,
                  text: say(
                    `${ca}-д итгэмжлэгдсэн тал болох, AUTH ба SIGN, SDK.`,
                    `Becoming a relying party of the ${ca}, AUTH and SIGN, the SDKs.`,
                  ),
                  href: "/dev/eid",
                  tag: "/dev/eid",
                },
                {
                  tone: "teal",
                  icon: I.code,
                  title: say("Апп бүтээх", "Build apps"),
                  text: say(
                    "pkg/nexus, App Store, багц апп, mini app, AI холбогч.",
                    "pkg/nexus, the App Store, package apps, mini apps, AI connectors.",
                  ),
                  href: "/dev/build",
                  tag: "/dev/build",
                },
                {
                  tone: "amber",
                  icon: I.book,
                  title: say("Баримт бичиг", "Documentation"),
                  text: say(
                    "Платформын бүх баримт — кодоос уншиж бичсэн, нэвтрэлтгүй.",
                    "All of the platform's documentation — read from the code, no sign-in.",
                  ),
                  doc: "",
                  tag: "docs ↗",
                },
                {
                  tone: "sky",
                  icon: I.sparkle,
                  title: say("Танилцуулга", "Presentations"),
                  text: say("Хөгжүүлэгчдэд зориулсан слайд — монгол, англи, PPTX.", "The deck for builders — Mongolian, English, PPTX."),
                  doc: "presentations/developer",
                  tag: "docs ↗",
                },
              ]}
            />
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
            <MainAction />
            <DocLink slug="systems-developer" button>
              {say("Баримт бичиг", "Docs")}
            </DocLink>
          </section>
        </main>
      </div>
    </DeveloperSite>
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
      className="min-w-0 max-w-[620px] flex-[1_1_480px] rounded-[22px] border border-line bg-surface p-4 shadow-[0_28px_60px_-36px_var(--primary)] sm:p-5"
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
