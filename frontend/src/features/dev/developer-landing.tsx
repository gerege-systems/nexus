"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

import UserSignIn from "@/features/landing/hero-sign-in";

import { BrandAccent } from "@/shared/brand-accent";
import LanguageSwitcher from "@/shell/language-switcher";
import { Glyph, I, Tag, Tick, min, useSay, type Tone } from "@/shared/landing-kit";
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
  const [local, setLocal] = useState<null | { usernameLogin: boolean }>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api
      .ssoConfig()
      .then(
        // The home page's rule (src/features/auth/sign-in.ts).
        (sso) => (sso.enabled && sso.local_login === false ? null : { usernameLogin: sso.username_login !== false }),
        () => ({ usernameLogin: true }),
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

  return (
    <BrandAccent className="lx cp-door">
      <div id="top">
        <header className="lx-nav">
          <div className="lx-nav__bar">
            <a href="#top" className="lx-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logoUrl} alt="" width={36} height={36} />
              <span>{brand.name}</span>
              <span className="lx-chip lx-chip--tiny t-blue cp-door__chip">{say("Хөгжүүлэгч", "Developers")}</span>
            </a>
            <nav className="lx-nav__links" aria-label={say("Үндсэн цэс", "Main menu")}>
              <a href="#views">{say("Юу хийх", "What you do")}</a>
              <a href="#flow">{say("Нэгтгэл", "Integrate")}</a>
            </nav>
            <div className="lx-nav__actions">
              <span className="lx-lang">
                <LanguageSwitcher />
              </span>
              <button type="button" onClick={go} className="lx-pill lx-pill--accent lx-pill--icon">
                <span aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/eid-mongolia.png" alt="" width={26} height={26} />
                </span>
                {brand.eid.name}
              </button>
              {local ? <UserSignIn open={open} onOpenChange={setOpen} usernameLogin={local.usernameLogin} next={next || "/dev"} /> : null}
            </div>
          </div>
        </header>

        <main>
          <section className="cp-hero" aria-labelledby="dev-hero-title">
            <div className="lx-col cp-hero__copy">
              <span className="lx-proof cp-hero__proof">
                <span className="lx-proof__mark t-blue" aria-hidden="true">
                  <Glyph d={I.code} size={16} width={2.4} />
                </span>
                {host ? `${host} · ` : ""}
                {say("Хөгжүүлэгчийн төв", "Developer centre")}
              </span>
              <h1 id="dev-hero-title">
                {say(`«${brand.name}-ээр нэвтрэх» —`, `“Sign in with ${brand.name}”,`)}
                <br />
                <em>{say("таны апп дээр.", "in your app.")}</em>
              </h1>
              <p className="lx-hero__lede">
                {say(
                  `OAuth2 / OpenID Connect клиентээ бүртгэж, буцах хаяг, хамрах хүрээ, түлхүүрээ удирдана; ${ca}-д итгэмжлэгдсэн тал болох өргөдлөө өгнө.`,
                  `Register your OAuth2 / OpenID Connect clients and manage their redirect URIs, scopes and keys; apply to the ${ca} to become a relying party.`,
                )}
              </p>
              <div className="cp-hero__cta">
                <button type="button" onClick={go} className="lx-pill lx-pill--accent lx-pill--large">
                  {say("Нэвтрэх", "Sign in")} <ArrowRight aria-hidden="true" />
                </button>
                <a href="#views" className="lx-pill lx-pill--light lx-pill--large">
                  {say("Юу хийх вэ", "What you do")}
                </a>
              </div>
              <ul className="lx-hero__ticks cp-hero__ticks">
                <li>
                  <Tick tone="blue" />
                  OAuth2 · OIDC
                </li>
                <li>
                  <Tick tone="teal" />
                  {say(`${brand.eid.name}-ээр нэвтэрнэ`, `Sign in with ${brand.eid.name}`)}
                </li>
                <li>
                  <Tick tone="amber" />
                  {say("Хэрэглээ нүдэн дээр", "Activity in view")}
                </li>
              </ul>
            </div>
            <DeveloperMock />
          </section>

          <section className="lx-s" id="views" aria-labelledby="dev-views-title">
            <div className="lx-center">
              <Tag tone="blue">{say("ЮУ ХИЙХ ВЭ", "WHAT YOU DO")}</Tag>
              <h2 className="lx-h2" id="dev-views-title">
                {say("Нэг газар — ", "One place, ")}
                <em>{say("бүх нэгтгэл", "every integration")}</em>
              </h2>
              <p className="lx-p">
                {say(
                  "Апп, буцах хаяг, хамрах хүрээ, түлхүүр, хэрэглээ, CA өргөдөл — өөрийн дансаар.",
                  "Apps, redirect URIs, scopes, keys, activity and the CA application — under your own account.",
                )}
              </p>
            </div>
            <div className="lx-grid lx-grid--even" style={min("320px")}>
              {views.map((view) => (
                <div key={view.path} className={`lx-box cp-feature t-${view.tone}`}>
                  <span className="lx-spread">
                    <span className="lx-icon lx-icon--lift">
                      <Glyph d={view.icon} size={22} />
                    </span>
                    <span className="lx-chip lx-chip--flat lx-mono">{view.path}</span>
                  </span>
                  <b className="lx-b17">{view.title}</b>
                  <span className="lx-body14">{view.text}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="lx-s lx-s--band" id="flow" aria-labelledby="dev-flow-title">
            <div className="lx-band lx-band--row t-blue cp-trust">
              <div className="lx-col" style={{ flex: "1 1 400px" }}>
                <Tag tone="blue" card>
                  {say("НЭГТГЭЛ", "INTEGRATE")}
                </Tag>
                <h2 className="lx-h2" id="dev-flow-title">
                  {say("Дөрвөн алхам — ", "Four steps, ")}
                  <em>{say("нэвтрэх товч", "a sign-in button")}</em>
                </h2>
                <p className="lx-p">
                  {say(
                    "Хэрэглэгч таны апп дээр нууц үг үүсгэхгүй: тэр өөрийн дансаар нэвтэрч, та id_token авна.",
                    "Your users make no new password: they sign in with the account they have, and you get an id_token.",
                  )}
                </p>
                <span className="lx-wrap">
                  {["/dev/apps", "/dev/ca", "/dev/docs"].map((path) => (
                    <span key={path} className="lx-chip lx-mono">
                      {path}
                    </span>
                  ))}
                </span>
              </div>
              <div className="cp-tx" style={{ flex: "1 1 480px" }}>
                <div className="cp-tx__head lx-mono">
                  {say("Таны апп", "Your app")} → {brand.name}
                </div>
                <div className="cp-tx__body">
                  {steps.map(([tone, n, text]) => (
                    <span key={n} className={`t-${tone}`}>
                      <b className="lx-mono">{n}</b>
                      {text}
                    </span>
                  ))}
                  <span className="cp-tx__commit lx-mono">
                    {say("хэрэглэгч буцаж ирнэ — id_token-той", "the user comes back — with an id_token")}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="lx-s lx-s--band" id="signin" aria-labelledby="dev-signin-title">
            <div className="cp-signin">
              <div className="cp-signin__copy">
                <span className="cp-signin__only">
                  <i />
                  {say("ХӨГЖҮҮЛЭГЧДЭД", "FOR DEVELOPERS")}
                </span>
                <h2 className="lx-h2 lx-h2--md" id="dev-signin-title">
                  {say("Анхны аппаа", "Ready to register")}
                  <br />
                  <em>{say("бүртгэх үү?", "your first app?")}</em>
                </h2>
                <p className="lx-cta__lede">
                  {say(
                    `${brand.name}-ийн дансаараа нэвтэрнэ. Анх ирэхэд хөгжүүлэгчийн модуль таны ажлын талбарт өөрөө суулгагдана.`,
                    `Sign in with your ${brand.name} account. The first time, the developer module installs itself in your workspace.`,
                  )}
                </p>
              </div>
              <div className="cp-card">
                <span className="lx-headrow">
                  <span className="lx-icon lx-icon--soft t-blue">
                    <Glyph d={I.code} size={22} />
                  </span>
                  <span>
                    <b className="lx-b18">{say("Хөгжүүлэгчийн төв", "Developer centre")}</b>
                    {host ? <span className="lx-mono cp-card__host">{host}</span> : null}
                  </span>
                </span>
                <button type="button" onClick={go} className="lx-pill lx-pill--accent lx-pill--large" style={{ justifyContent: "center" }}>
                  {say("Нэвтрэх", "Sign in")} <ArrowRight aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </main>

        <footer className="lx-footer">
          <div className="lx-footer__bottom cp-door__foot">
            <span>
              © 2026 Gerege Systems LLC · {brand.name} {say("Хөгжүүлэгч", "Developers")}
            </span>
            <span className="lx-wrap lx-mono">{host ? <span>{host}</span> : null}</span>
          </div>
        </footer>
      </div>
    </BrandAccent>
  );
}

/** The site itself, drawn: the apps table. Decorative. */
function DeveloperMock() {
  const say = useSay();
  const rows: [string, string, Tone][] = [
    ["shop.example.mn", say("Идэвхтэй", "Active"), "teal"],
    ["crm.example.mn", say("Идэвхтэй", "Active"), "teal"],
    ["app.example.mn", say("Тест", "Test"), "amber"],
  ];
  return (
    <div className="cp-mock" aria-hidden="true">
      <div className="cp-mock__main" style={{ gridColumn: "1 / -1" }}>
        <span className="lx-spread">
          <b className="lx-b16">{say("Миний аппууд", "My apps")}</b>
          <span className="cp-mock__ok t-blue">
            <i className="lx-dot" />
            OIDC
          </span>
        </span>
        <div className="cp-mock__tiles">
          <span className="t-blue">
            <small>{say("OAuth2 клиент", "OAuth2 clients")}</small>
            <b>3</b>
          </span>
          <span className="t-violet">
            <small>{say("Буцах хаяг", "Redirect URIs")}</small>
            <b>5</b>
          </span>
          <span className="t-teal">
            <small>{say("Нэвтрэлт · 24ц", "Sign-ins · 24h")}</small>
            <b>1,284</b>
          </span>
        </div>
        <div className="cp-mock__table">
          <div className="cp-mock__row cp-mock__row--head">
            <span>client</span>
            <span>{say("Төлөв", "State")}</span>
            <span>scopes</span>
          </div>
          {rows.map(([name, state, tone]) => (
            <div key={name} className="cp-mock__row">
              <span className="lx-mono">{name}</span>
              <span className={`lx-chip lx-chip--tiny t-${tone}`}>{state}</span>
              <span className="lx-mono">openid · profile</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
