"use client";

/**
 * The developer site's front door for a stranger (developer.*), in the docs
 * site's manner (features/docs/docs-site.tsx): a bar naming the console's goals,
 * the way in (sign in, or back to the console), the footer. The goals themselves
 * are the console's three panels (console-frame), readable signed in or not. The
 * repository's documentation lives on the docs site (DOCS_HOST); every «docs»
 * link here goes there (DocLink).
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

import UserSignIn from "@/features/auth/user-sign-in";
import { BrandAccent } from "@/shared/brand-accent";
import { EidButtonFace } from "@/shared/eid-button";
import { Glyph, Icon, useSay, type Tone } from "@/shared/landing-kit";
import { useBrand } from "@/shared/brand-context";
import LanguageSwitcher from "@/shell/language-switcher";
import { api } from "@/shell/api";

type SiteState = { docsBase: string; signedIn: boolean };
const SiteContext = createContext<SiteState>({ docsBase: "", signedIn: false });

/** Where a document is on the docs site: `<docs host>/docs/<slug>` (pages.mjs slugs). */
export function useDocHref() {
  const { docsBase } = useContext(SiteContext);
  return (slug?: string) => `${docsBase}/docs${slug ? `/${slug}` : ""}`;
}

/**
 * Sends the visitor to sign in and back to `next`. On developer.* identity
 * belongs to the platform's provider (`/auth/sso/config`), so the browser goes
 * to the flow's start; a deployment that is its own identity signs people in on
 * this host's /login. A failed config read counts as "no provider".
 */
export function signIn(next: string) {
  const back = encodeURIComponent(next || "/dev");
  api
    .ssoConfig()
    .then((sso) => (sso.enabled && sso.start_url ? `${sso.start_url}?next=${back}` : `/login?next=${back}`))
    .catch(() => `/login?next=${back}`)
    .then((target) => window.location.assign(target));
}

/** The sign-in action: the home page's widget where this deployment signs people in itself, the provider's flow where not. */
function useSignIn(next: string) {
  const [local, setLocal] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api
      .ssoConfig()
      .then(
        (sso) => !(sso.enabled && sso.local_login === false),
        () => true,
      )
      .then(setLocal);
  }, []);
  return {
    go: () => (local ? setOpen(true) : signIn(next)),
    widget: local ? <UserSignIn open={open} onOpenChange={setOpen} next={next || "/dev"} /> : null,
  };
}

const primaryButton =
  "inline-flex h-12 items-center gap-2.5 rounded-xl bg-accent px-5 text-[15px] font-semibold text-on-accent hover:bg-accent-hover";
const secondaryButton =
  "inline-flex h-12 items-center gap-2 rounded-xl border border-line-strong bg-surface px-5 text-[15px] font-semibold text-foreground hover:bg-surface-hover";

/** The page's main call: sign in, or — signed in — open the console. */
export function MainAction({ label }: { label?: string }) {
  const say = useSay();
  const { signedIn } = useContext(SiteContext);
  const { go, widget } = useSignIn("/dev");
  if (signedIn)
    return (
      <Link href="/" className={primaryButton}>
        {label ?? say("Консол руу", "Open the console")} <ArrowRight aria-hidden size={16} />
      </Link>
    );
  return (
    <>
      <button type="button" onClick={go} className={primaryButton}>
        {label ?? say("Нэвтрэх", "Sign in")} <ArrowRight aria-hidden size={16} />
      </button>
      {widget}
    </>
  );
}

/** A link to the docs site, opened in place (the docs are this platform's own). */
export function DocLink({ slug, children, button = false }: { slug?: string; children: ReactNode; button?: boolean }) {
  const href = useDocHref()(slug);
  return (
    <a href={href} className={button ? secondaryButton : "inline-flex items-center gap-1 font-semibold text-accent hover:underline"}>
      {children}
      <ArrowUpRight aria-hidden size={button ? 16 : 14} />
    </a>
  );
}

/** A titled part of a page, with an anchor. */
export function Section({
  id,
  eyebrow,
  title,
  lead,
  children,
}: {
  id: string;
  eyebrow?: string;
  title: ReactNode;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-12 scroll-mt-28">
      {eyebrow ? <div className="text-xs font-semibold tracking-[.06em] text-subtle uppercase">{eyebrow}</div> : null}
      <h2 id={`${id}-title`} className="mt-1.5 text-[1.625rem] font-bold tracking-tight text-foreground [&_span]:text-accent">
        {title}
      </h2>
      {lead ? <p className="mt-1.5 max-w-[760px] text-[15px] leading-relaxed text-subtle">{lead}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Cards with an icon; `href` makes one a link (a docs slug with `doc`). */
export function CardGrid({
  items,
}: {
  items: { tone: Tone; icon: string; title: string; text: ReactNode; href?: string; doc?: string; tag?: string }[];
}) {
  const docHref = useDocHref();
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const href = item.doc !== undefined ? docHref(item.doc) : item.href;
        const body = (
          <>
            <Icon tone={item.tone}>
              <Glyph d={item.icon} size={22} width={1.9} />
            </Icon>
            <b className="text-[17px] font-bold">{item.title}</b>
            <span className="text-sm leading-normal text-subtle">{item.text}</span>
            {item.tag ? <span className="mt-auto font-mono text-xs font-medium text-accent">{item.tag}</span> : null}
          </>
        );
        const box = "flex min-h-[150px] flex-col items-start gap-2 rounded-[18px] border border-line bg-surface p-4.5";
        return href ? (
          <a key={item.title} href={href} className={cn(box, "text-foreground no-underline hover:border-accent-border")}>
            {body}
          </a>
        ) : (
          <div key={item.title} className={box}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** The bar, the page, the footer. */
export default function DeveloperSite({
  current,
  docsBase,
  signedIn,
  next = "/dev",
  children,
}: {
  current: "home";
  docsBase: string;
  signedIn: boolean;
  next?: string;
  children: ReactNode;
}) {
  const say = useSay();
  const brand = useBrand();
  const { go, widget } = useSignIn(next);
  const host = typeof window === "undefined" ? "" : window.location.host;
  const pages: [string, string, string][] = [
    ["home", "/", say("Нүүр", "Home")],
    ["/dev/build", "/dev/build", say("Апп бүтээх", "Build apps")],
    ["/dev/login", "/dev/login", say(`${brand.name}-аар нэвтрүүлэх`, `Sign in with ${brand.name}`)],
    ["/dev/eid", "/dev/eid", brand.eid.name],
    ["/dev/docs", "/dev/docs", say("API лавлах", "API reference")],
  ];
  const docsHref = `${docsBase}/docs`;
  const tab = (key: string) =>
    cn(
      "flex h-10 shrink-0 items-center rounded-xl px-3.5 text-[15px] font-medium no-underline",
      key === current ? "bg-accent-soft text-accent" : "text-foreground hover:bg-surface-hover",
    );

  return (
    <SiteContext.Provider value={{ docsBase, signedIn }}>
      <BrandAccent className="lx min-h-dvh bg-background text-foreground">
        <div className="sticky top-0 z-sticky bg-background/85 px-4 pt-[14px] pb-2 backdrop-blur sm:px-6">
          <header className="mx-auto flex min-h-16 max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-2 rounded-[20px] border border-line bg-surface py-2.5 pr-3 pl-4 shadow-[0_10px_30px_-22px_var(--primary)]">
            <Link href="/" className="flex min-w-0 items-center gap-2.5 no-underline">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logoUrl} alt="" width={36} height={36} className="size-9 shrink-0 rounded-full" />
              <span className="truncate text-lg font-bold tracking-tight text-accent">{brand.name}</span>
              <span className="rounded-full border border-accent-border bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent max-sm:hidden">
                {say("Хөгжүүлэгч", "Developers")}
              </span>
            </Link>
            <nav
              aria-label={say("Хэсгүүд", "Sections")}
              className="order-last flex w-full gap-1 overflow-x-auto [scrollbar-width:none] md:order-none md:w-auto md:flex-1 md:justify-center"
            >
              {pages.map(([key, href, label]) => (
                <Link key={key} href={href} aria-current={key === current ? "page" : undefined} className={tab(key)}>
                  {label}
                </Link>
              ))}
              <a
                href={docsHref}
                className="flex h-10 shrink-0 items-center rounded-xl px-3.5 text-[15px] font-medium text-foreground no-underline hover:bg-surface-hover"
              >
                {say("Баримт бичиг", "Docs")}
                <ArrowUpRight aria-hidden size={14} className="ms-1" />
              </a>
            </nav>
            <div className="ml-auto flex items-center gap-2.5 md:ml-0">
              <span className="lx-lang">
                <LanguageSwitcher />
              </span>
              {signedIn ? (
                <Link
                  href="/"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold whitespace-nowrap text-on-accent no-underline hover:bg-accent-hover"
                >
                  {say("Консол", "Console")} <ArrowRight aria-hidden size={15} />
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={go}
                    className="inline-flex h-11 items-center gap-2.5 rounded-xl bg-accent px-4 text-sm font-semibold whitespace-nowrap text-on-accent hover:bg-accent-hover"
                  >
                    <EidButtonFace label={say("Нэвтрэх", "Sign in")} />
                  </button>
                  {widget}
                </>
              )}
            </div>
          </header>
        </div>

        <main>{children}</main>

        <footer className="border-t border-line bg-surface">
          <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-[1.6fr_1fr_1fr] sm:px-6">
            <div>
              <span className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={brand.logoUrl} alt="" width={32} height={32} className="size-8 rounded-full" />
                <b className="text-base">
                  {brand.name} {say("Хөгжүүлэгч", "Developers")}
                </b>
              </span>
              <p className="mt-3 max-w-[380px] text-sm leading-relaxed text-subtle">
                {say(
                  "OAuth2 / OIDC клиент, e-ID итгэмжлэгдсэн тал, App Store-ын апп — нэг газраас. Баримт бичиг бүхэлдээ docs сайтад.",
                  "OAuth2 / OIDC clients, e-ID relying parties and App Store apps — from one place. All documentation lives on the docs site.",
                )}
              </p>
            </div>
            <nav aria-label={say("Заавар", "Guides")} className="flex flex-col gap-2 text-sm">
              <b className="mb-1">{say("Заавар", "Guides")}</b>
              {pages.slice(1).map(([key, href, label]) => (
                <Link key={key} href={href} className="text-muted no-underline hover:text-foreground">
                  {label}
                </Link>
              ))}
            </nav>
            <nav aria-label={say("Баримт бичиг", "Docs")} className="flex flex-col gap-2 text-sm">
              <b className="mb-1">{say("Баримт бичиг", "Docs")}</b>
              {[
                ["systems-developer", say("Хөгжүүлэгчийн портал", "Developer portal")],
                ["identity", say("Танилт ба эрх", "Identity")],
                ["modules", say("App бичих", "Writing an app")],
                ["systems-app-store", "App Store"],
              ].map(([slug, label]) => (
                <a key={slug} href={`${docsHref}/${slug}`} className="text-muted no-underline hover:text-foreground">
                  {label}
                </a>
              ))}
            </nav>
          </div>
          <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-3 border-t border-line px-4 py-4 text-[13px] text-subtle sm:px-6">
            <span>© 2026 Gerege Systems LLC</span>
            {host ? <span className="font-mono">{host}</span> : null}
          </div>
        </footer>
      </BrandAccent>
    </SiteContext.Provider>
  );
}

export { primaryButton, secondaryButton };
