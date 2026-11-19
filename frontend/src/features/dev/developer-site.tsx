"use client";

/**
 * The developer site's public pages (developer.*): the front door and the guides
 * — /dev/start, /dev/oidc, /dev/eid, /dev/build — readable signed in or not, in
 * the docs site's manner (features/docs/docs-site.tsx): a bar whose sections are
 * real pages, the way in (sign in, or back to the console), the footer. The
 * repository's documentation itself lives on the docs site (DOCS_HOST); every
 * «docs» link here goes there (DocLink).
 *
 * The pieces under the frame (Section, Code, Steps, CardGrid, Facts, DocLink)
 * are what the guide pages are written with.
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import UserSignIn from "@/features/auth/user-sign-in";
import { BrandAccent } from "@/shared/brand-accent";
import { EidButtonFace } from "@/shared/eid-button";
import { Glyph, Icon, useSay, type Tone } from "@/shared/landing-kit";
import { useBrand } from "@/shared/brand-context";
import LanguageSwitcher from "@/shell/language-switcher";
import { api } from "@/shell/api";

/** The site's guide pages, in the bar's order. The front door is "/". */
export const DEV_GUIDES = ["/dev/start", "/dev/oidc", "/dev/eid", "/dev/build"] as const;
export type DevPageKey = "home" | (typeof DEV_GUIDES)[number];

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

/** A guide page's head: eyebrow, title (its <span> takes the accent), the lead. */
export function PageHead({ eyebrow, title, lead }: { eyebrow: string; title: ReactNode; lead: string }) {
  return (
    <div className="max-w-[760px]">
      <div className="text-xs font-semibold tracking-[.06em] text-accent uppercase">{eyebrow}</div>
      <h1 className="mt-2 text-[2.25rem] leading-[1.1] font-bold tracking-tight text-foreground sm:text-[2.875rem] [&_span]:text-accent">
        {title}
      </h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">{lead}</p>
    </div>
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

/** A code or request sample, with its label. */
export function Code({ label, code }: { label?: string; code: string }) {
  return (
    <figure className="m-0 overflow-hidden rounded-[18px] border border-line bg-surface">
      {label ? (
        <figcaption className="border-b border-line px-4 py-2.5 font-mono text-xs font-semibold text-subtle">{label}</figcaption>
      ) : null}
      <pre className="m-0 overflow-x-auto bg-background p-4 font-mono text-[13px] leading-[1.7] font-medium whitespace-pre">{code}</pre>
    </figure>
  );
}

/** Numbered steps, each a title and a line. */
export function Steps({ items }: { items: { title: string; text: ReactNode }[] }) {
  return (
    <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item, i) => (
        <li key={item.title} className="flex flex-col gap-2 rounded-[18px] border border-line bg-surface p-4.5">
          <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">{i + 1}</span>
          <b className="text-[16px] font-bold">{item.title}</b>
          <span className="text-sm leading-normal text-subtle">{item.text}</span>
        </li>
      ))}
    </ol>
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

/** Two-column facts: a name and what it is. */
export function Facts({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <div className="overflow-hidden rounded-[18px] border border-line bg-surface">
      {rows.map(([name, value], i) => (
        <div
          key={i}
          className="grid grid-cols-1 gap-1 border-b border-line px-4 py-3 last:border-b-0 sm:grid-cols-[minmax(0,240px)_1fr] sm:gap-4"
        >
          <span className="font-mono text-[13px] font-semibold break-all text-foreground">{name}</span>
          <span className="text-sm leading-normal text-muted">{value}</span>
        </div>
      ))}
    </div>
  );
}

/** At a guide's foot: read more on the docs site, and the next guide. */
export function PageFoot({ docs, next }: { docs: { slug: string; label: string }[]; next?: { href: string; label: string } }) {
  const say = useSay();
  return (
    <div className="mt-14 flex flex-wrap items-stretch gap-3.5 border-t border-line pt-6">
      <div className="min-w-0 flex-[2_1_420px] rounded-[18px] border border-line bg-surface p-4.5">
        <b className="text-sm font-bold">{say("Дэлгэрэнгүй — баримт бичгийн сайтад", "In depth — on the docs site")}</b>
        <ul className="m-0 mt-2.5 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-sm">
          {docs.map((doc) => (
            <li key={doc.slug}>
              <DocLink slug={doc.slug}>{doc.label}</DocLink>
            </li>
          ))}
        </ul>
      </div>
      {next ? (
        <Link
          href={next.href}
          className="flex min-w-0 flex-[1_1_240px] flex-col items-end justify-center gap-1 rounded-[18px] border border-line bg-surface p-4.5 text-end no-underline hover:border-accent-border"
        >
          <small className="text-xs font-semibold text-subtle uppercase">{say("Дараагийнх", "Next")}</small>
          <b className="text-lg font-bold text-foreground">{next.label} →</b>
        </Link>
      ) : null}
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
  current: DevPageKey;
  docsBase: string;
  signedIn: boolean;
  next?: string;
  children: ReactNode;
}) {
  const say = useSay();
  const brand = useBrand();
  const { go, widget } = useSignIn(next);
  const host = typeof window === "undefined" ? "" : window.location.host;
  const pages: [DevPageKey, string, string][] = [
    ["home", "/", say("Нүүр", "Home")],
    ["/dev/start", "/dev/start", say("Эхлэх", "Quickstart")],
    ["/dev/oidc", "/dev/oidc", "OAuth2 · OIDC"],
    ["/dev/eid", "/dev/eid", say(`${brand.eid.name}`, `${brand.eid.name}`)],
    ["/dev/build", "/dev/build", say("Апп бүтээх", "Build apps")],
  ];
  const docsHref = `${docsBase}/docs`;
  const tab = (key: DevPageKey) =>
    cn(
      "flex h-10 shrink-0 items-center rounded-xl px-3.5 text-[15px] font-medium no-underline",
      key === current ? "bg-accent-soft text-accent" : "text-foreground hover:bg-surface-hover",
    );

  return (
    <SiteContext.Provider value={{ docsBase, signedIn }}>
      <BrandAccent className="lx min-h-dvh bg-background text-foreground">
        <div className="sticky top-0 z-sticky bg-background/85 px-4 pt-[14px] pb-2 backdrop-blur sm:px-6">
          <header className="mx-auto flex min-h-16 max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-2 rounded-[20px] border border-line bg-surface py-2.5 pr-3 pl-4 shadow-[0_10px_30px_-22px_var(--accent)]">
            <Link href="/" className="flex min-w-0 items-center gap-2.5 no-underline">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logoUrl} alt="" width={36} height={36} className="size-9 shrink-0 rounded-full" />
              <span className="truncate text-lg font-bold tracking-tight text-accent">{brand.name}</span>
              <span className="rounded-full border border-accent-border bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent max-sm:hidden">
                {say("Хөгжүүлэгч", "Developers")}
              </span>
            </Link>
            <nav
              // The current page in view: on a phone it may sit past the row's edge.
              ref={(el) => el?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" })}
              aria-label={say("Хэсгүүд", "Sections")}
              className="order-last flex w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-background p-1 [scrollbar-width:none] md:order-none md:w-auto md:flex-1 md:justify-center md:rounded-none md:border-0 md:bg-transparent md:p-0"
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
              {/* On a phone the bar keeps the brand and the way in, as nexus.gerege.net's home does; the language
                  switch is in the footer there. */}
              <span className="lx-lang max-sm:hidden">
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
                    aria-label={say("e-ID-ээр нэвтрэх", "Sign in with e-ID")}
                    className="inline-flex h-11 items-center gap-2.5 rounded-xl bg-accent px-4 text-sm font-semibold whitespace-nowrap text-on-accent hover:bg-accent-hover max-sm:rounded-full max-sm:px-5 max-sm:[&_.eid-btn\_\_label]:hidden max-sm:[&_.eid-btn\_\_sep]:hidden max-sm:[&>svg:last-child]:hidden"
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
            <span className="flex items-center gap-3">
              {host ? <span className="font-mono">{host}</span> : null}
              {/* The phone's language switch: on wider screens it is in the bar. */}
              <span className="lx-lang sm:hidden">
                <LanguageSwitcher />
              </span>
            </span>
          </div>
        </footer>
      </BrandAccent>
    </SiteContext.Provider>
  );
}

/** The width every public page's body sits in. */
export function PageBody({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-[1240px] px-4 pt-8 pb-6 sm:px-6">{children}</div>;
}

export { primaryButton, secondaryButton };
