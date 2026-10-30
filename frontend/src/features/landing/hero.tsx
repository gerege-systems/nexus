"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ArrowUpRight, FileSignature } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@gerege-systems/ui";

import { useBrandAccentScope } from "@/shared/brand-accent";
import { useBrand } from "@/shared/brand-context";
import { appear } from "@/shared/motion";
import EIDWidget from "@/features/auth/eid-widget";
import HeroSignIn from "@/features/landing/hero-sign-in";
import LandingPicture from "@/features/landing/landing-picture";
import { Glyph, I, Tick, useSay, type Tone } from "@/shared/landing-kit";
import { useAccess } from "@/shell/access";
import { contracts, InboxItem } from "@/features/documents/contracts-api";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { START_EVENT } from "@/shared/landing";
import type { LandingImage } from "@/features/landing/landing-media";

/**
 * The first screen: what the platform is in two lines, the one button a
 * visitor came for, and the platform itself drawn underneath — one process,
 * three planes, one kernel, one database.
 *
 * The one button does what the visitor most likely came to do, and so it
 * depends on who they are:
 *
 *   a visitor — "visit the platform", the link to /login: the sign-in screen
 *     with every way in this deployment offers (and, on a deployment that is
 *     somebody else's client, the hand-off to it).
 *   on a deployment that signs people in itself, the header's and the closing
 *     band's "sign in with eID" open eID Mongolia's own dialog
 *     (public/eid-login.js) right here: the widget is mounted in the hero
 *     without its button, and START_EVENT asks for its open(). Until the
 *     widget's script has loaded they open the sign-in card instead — eID, and
 *     the password where the console has it on (auth.username_login).
 *   signed in — into the platform, or straight to the contracts waiting for
 *     them when the Documents module answers; those are listed under the
 *     button, because a director who signed in with eID is looking for exactly
 *     that and nothing else.
 *
 * A deployment's own picture (LANDING_MEDIA_FILE → `hero`) takes the
 * drawing's place.
 */
export default function Hero({
  localSignIn = true,
  usernameLogin = false,
  signedIn = true,
  image,
  developers = false,
}: {
  localSignIn?: boolean;
  usernameLogin?: boolean;
  signedIn?: boolean;
  image?: LandingImage | null;
  // The page has a developers section to point the second button at.
  developers?: boolean;
}) {
  const { t } = useI18n();
  const say = useSay();
  // Нэвтэрсэн хүнд энэ хуудас ӨӨР асуултад хариулна: «надад юу ирсэн бэ».
  // Нөхцөл нь зөвхөн `me` — эхний client render дээр null тул сервертэй яг
  // ижил markup гарна (hydration зөрөхгүй), нэвтрээгүй зочинд юу ч
  // өөрчлөгдөхгүй.
  const { me } = useAccess(signedIn);
  const [contractInbox, setContractInbox] = useState<InboxItem[] | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  // eID's own dialog, once the widget has loaded; until then, the card.
  const eidOpen = useRef<(() => void) | null>(null);
  const brand = useBrand();
  const accentScope = useBrandAccentScope();

  // A signed-in account, or even an installed Documents module, is not evidence
  // that this distribution carries the newer contracts API. The screen is a
  // capability client, so only a successful endpoint response may advertise
  // it. Current base and client distributions do not provide that endpoint.
  useEffect(() => {
    let alive = true;
    if (!me) {
      setContractInbox(null);
      return () => {
        alive = false;
      };
    }
    contracts
      .inbox(false)
      .then((response) => {
        if (alive) setContractInbox(response.items);
      })
      .catch(() => {
        if (alive) setContractInbox(null);
      });
    return () => {
      alive = false;
    };
  }, [me]);

  const showContracts = Boolean(me && contractInbox !== null);
  // A visitor signs in right here: the card opens over the page.
  const signInHere = localSignIn && !me;

  // The header's button, answered. Cancelling the event tells the header the
  // card is open, so it does not also follow its link to /login.
  useEffect(() => {
    if (!signInHere) return;
    const onStart = (event: Event) => {
      event.preventDefault();
      if (eidOpen.current) eidOpen.current();
      else setSignInOpen(true);
    };
    window.addEventListener(START_EVENT, onStart);
    return () => window.removeEventListener(START_EVENT, onStart);
  }, [signInHere]);

  return (
    <div className="lx-hero-wrap">
      <section className="lx-hero" aria-labelledby="lx-hero-title">
        <span className="lx-hero__word" aria-hidden="true">
          NEXUS
        </span>
        <span {...appear(0)} className={`lx-proof ${appear(0).className}`}>
          <span className="lx-proof__mark" aria-hidden="true">
            <Glyph d="M12 3 3 8l9 5 9-5-9-5zM3 16l9 5 9-5M3 12l9 5 9-5" size={16} width={2.4} />
          </span>
          {say("Gerege Eco System-ийн суурь платформ", "The foundation of the Gerege Eco System")}
        </span>
        <h1 id="lx-hero-title" {...appear(1)}>
          {say("Байгууллагын бүх систем", "Every system an organisation runs,")}
          <br />
          <em>{say("нэг найдвартай цөм дээр.", "on one dependable core.")}</em>
        </h1>
        <p className={`lx-hero__lede ${appear(2).className}`} style={appear(2).style}>
          {say(
            "Танилт, эрх, апп, гарын үсэг, тайлан, AI, хяналт — нэг платформд. Хүн нэг удаа eID Mongolia-аар нэвтэрч, байгууллага бүр өөрийн хананы цаана ажиллана.",
            "Identity, permissions, apps, signatures, reports, AI and monitoring on one platform. A person signs in once with eID Mongolia, and every organisation works behind its own wall.",
          )}
        </p>

        <div className={`lx-hero__cta ${appear(3).className}`} style={appear(3).style}>
          {showContracts ? (
            <Link href="/apps/documents/inbox" className="lx-pill lx-pill--accent lx-pill--large">
              {t("website.action.my_contracts")} <ArrowRight aria-hidden="true" />
            </Link>
          ) : me ? (
            <Link href={brand.homeUrl || "/apps"} className="lx-pill lx-pill--accent lx-pill--large">
              {t("website.action.open_platform")} <ArrowUpRight aria-hidden="true" />
            </Link>
          ) : (
            // Into the platform by its front door: the sign-in screen, with
            // every way in it offers. The header's and the closing band's
            // buttons are the ones that open eID right here.
            <Link href="/login" className="lx-pill lx-pill--accent lx-pill--large">
              {t("website.action.visit_platform")} <ArrowRight aria-hidden="true" />
            </Link>
          )}
          {developers ? (
            <a href="#developers" className="lx-pill lx-pill--light lx-pill--large">
              {say("Хөгжүүлэгчдэд", "For developers")}
            </a>
          ) : null}
        </div>

        {signInHere ? (
          <EIDWidget
            next={brand.homeUrl || "/account/dashboard"}
            hidden
            onReady={(open) => {
              eidOpen.current = open;
            }}
          />
        ) : null}

        <ul className="lx-hero__ticks">
          {TICKS.map(([tone, mn, en]) => (
            <li key={en}>
              <Tick tone={tone} />
              {say(mn, en)}
            </li>
          ))}
        </ul>

        {showContracts ? (
          <div className="lx-hero__inbox">
            <HeroInbox items={contractInbox || []} />
          </div>
        ) : null}

        {signInHere ? (
          <Dialog open={signInOpen} onOpenChange={setSignInOpen}>
            <DialogContent
              {...keepTypedInput()}
              size="sm"
              aria-describedby={undefined}
              className={accentScope?.className}
              style={accentScope?.style}
            >
              <DialogHeader>
                <DialogTitle>{t("auth.signin.title")}</DialogTitle>
              </DialogHeader>
              <HeroSignIn usernameLogin={usernameLogin} bare />
            </DialogContent>
          </Dialog>
        ) : null}
      </section>

      {image ? (
        <div className="lx-hero__visual" style={{ "--lx-hero-nudge": `${50 - (image.focusX ?? 50)}%` } as CSSProperties}>
          <LandingPicture image={image} alt={t("website.media.hero_alt")} sizes="(min-width: 1288px) 1240px, 100vw" priority />
        </div>
      ) : (
        <HeroPlanes />
      )}
    </div>
  );
}

const TICKS: [Tone, string, string][] = [
  ["eid", "eID Mongolia", "eID Mongolia"],
  ["blue", "OIDC provider", "OIDC provider"],
  ["teal", "RLS тусгаарлалт", "Row-level isolation"],
  ["violet", "5 AI провайдер", "5 AI providers"],
  ["amber", "4 native платформ", "4 native platforms"],
];

const CHAIN = ["RequestID", "Tracing", "Logger", "Recovery", "LoadShedder · 1000", "Metrics", "SecurityHeaders · CORS · CSRF"];
const KERNEL = ["dbguard", "eidflow", "flags", "security", "telemetry", "resilience", "settings"];

/**
 * One binary, drawn: every request through one middleware chain, into one of
 * three planes that never import each other, over one kernel and one
 * database. Read from the code (cmd/api, internal/*, the three schemas); the
 * page says all of it again in words.
 */
function HeroPlanes() {
  const say = useSay();
  const planes: { tone: Tone; icon: string; title: string; path: string; body: string; host: string; cookie: string }[] = [
    {
      tone: "blue",
      icon: I.building,
      title: say("Ажлын урсгал", "Workspace plane"),
      path: "/api/v1/*",
      body: say(
        "Байгууллага доторх хүн: гишүүнчлэл, эрх, апп, баримт, тайлан, SSO.",
        "A person inside an organisation: membership, permissions, apps, documents, reports, SSO.",
      ),
      host: "nexus.gerege.net",
      cookie: "session_token",
    },
    {
      tone: "teal",
      icon: I.person,
      title: say("Хүний урсгал", "Person plane"),
      path: "/api/v1/me/*",
      body: say(
        "Хүн өөрөө, аль ч байгууллагаас гадуур: түүнд ирсэн зүйлс, хүсэлт, хувийн аппууд.",
        "The person themselves, outside any organisation: what was sent to them, requests, personal apps.",
      ),
      host: "nexus.gerege.net",
      cookie: "session_token",
    },
    {
      tone: "amber",
      icon: I.shield,
      title: say("Операторын урсгал", "Operator plane"),
      path: "/api/platform/v1/*",
      body: say(
        "Суулгацыг удирдагч: байгууллагын амьдралын мөчлөг, аудит, квот, тохиргоо.",
        "Whoever runs the installation: organisation lifecycle, audit, quotas, settings.",
      ),
      host: "admin.nexus.gerege.net",
      cookie: "cp_session",
    },
  ];
  const schemas: [Tone, string, string][] = [
    ["blue", "workspace", say("33 хүснэгт", "33 tables")],
    ["teal", "registry", say("24 хүснэгт", "24 tables")],
    ["amber", "operator", say("8 хүснэгт", "8 tables")],
  ];
  const drop = (note?: string) => (
    <div className={`lx-planes__drop${note ? " lx-planes__drop--note" : ""}`}>
      <i className="t-blue" aria-hidden="true" />
      <i className="t-teal" aria-hidden="true" />
      <i className="t-amber" aria-hidden="true" />
      {note ? (
        <span className="lx-planes__note t-teal">
          <Glyph d={I.tick} size={14} width={2.4} />
          {note}
        </span>
      ) : null}
    </div>
  );
  return (
    <div className="lx-planes-wrap">
      <div className="lx-planes">
        <div className="lx-planes__in">
          <span className="lx-headrow">
            <span className="lx-icon lx-icon--sm lx-icon--grad">
              <Glyph d={I.arrow} size={20} width={2.2} />
            </span>
            <span>
              <b className="lx-b15">{say("Хүсэлт бүр нэг замаар", "Every request, one path")}</b>
              <span className="lx-mono lx-subtle">{say("cmd/api · нэг процесс", "cmd/api · one process")}</span>
            </span>
          </span>
          <span className="lx-chain lx-mono">
            {CHAIN.map((step, index) => (
              <Fragment key={step}>
                {index > 0 && (
                  <span className="lx-chain__to" aria-hidden="true">
                    →
                  </span>
                )}
                <span className={`lx-chip lx-chip--white t-${index === 4 ? "amber" : index === 6 ? "teal" : "blue"}`}>{step}</span>
              </Fragment>
            ))}
          </span>
        </div>
        {drop()}
        <div className="lx-planes__three">
          {planes.map((plane) => (
            <div key={plane.path} className={`lx-tint t-${plane.tone}`}>
              <span className="lx-headrow">
                <span className="lx-icon">
                  <Glyph d={plane.icon} size={22} />
                </span>
                <span>
                  <b className="lx-b18">{plane.title}</b>
                  <span className="lx-mono lx-ink">{plane.path}</span>
                </span>
              </span>
              <span className="lx-body14">{plane.body}</span>
              <span className="lx-wrap lx-push lx-mono">
                <span className="lx-chip lx-chip--white lx-chip--quiet">{plane.host}</span>
                <span className="lx-chip lx-chip--white lx-chip--quiet">{plane.cookie}</span>
              </span>
            </div>
          ))}
        </div>
        {drop(say("Урсгалууд хоорондоо import хийдэггүй — тест батална", "The planes never import each other, and a test proves it"))}
        <div className="lx-tint lx-planes__kernel t-blue">
          <span className="lx-headrow">
            <span className="lx-icon lx-icon--soft">
              <Glyph size={22}>
                <rect x="5" y="5" width="14" height="14" rx="2" />
                <rect x="9" y="9" width="6" height="6" rx="1" />
                <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
              </Glyph>
            </span>
            <span>
              <b className="lx-b17">{say("internal/platform — дундын цөм", "internal/platform — the shared core")}</b>
              <span className="lx-body13">
                {say("Урсгалууд цөмийг уншина, цөм урсгалыг мэдэхгүй.", "The planes read the kernel; the kernel knows nothing of them.")}
              </span>
            </span>
          </span>
          <span className="lx-wrap lx-mono">
            {KERNEL.map((name) => (
              <span key={name} className="lx-chip lx-chip--white">
                {name}
              </span>
            ))}
          </span>
        </div>
        <div className="lx-planes__stem" aria-hidden="true" />
        <div className="lx-planes__db">
          <span className="lx-headrow">
            <span className="lx-icon lx-icon--card">
              <Glyph d={I.database} size={22} />
            </span>
            <span>
              <b className="lx-b17">PostgreSQL</b>
              <span className="lx-body13">{say("Гурван schema · RLS бодлого · dbguard", "Three schemas · RLS policies · dbguard")}</span>
            </span>
          </span>
          <span className="lx-planes__schemas">
            {schemas.map(([tone, name, count]) => (
              <span key={name} className={`t-${tone}`}>
                <b className="lx-mono">{name}</b>
                <span>{count}</span>
              </span>
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}

/** The verification code, a box per digit — the way the eID widget draws it. */
export function Digits({ code, className = "lx-digits" }: { code: string; className?: string }) {
  return (
    <span className={className}>
      {code.split("").map((digit, index) => (
        <span key={index}>{digit}</span>
      ))}
    </span>
  );
}

/**
 * Нэвтэрсэн хүний ИРСЭН ГЭРЭЭ, hero-гийн товчны яг доор.
 *
 * Захирал eID-ээрээ орж ирээд өөр юу ч хайхгүй: гэрээ нь нүүрэн дээр нь
 * байна. Жагсаалт нь хариу хүлээж буй гэрээ л — түүх биш: нүүр хуудас бол
 * ажлын ширээ, архив нь Ирсэн гэрээ дэлгэцэд.
 */
function HeroInbox({ items }: { items: InboxItem[] }) {
  const { t } = useI18n();

  return (
    <div className="rounded-lg bg-surface shadow-lg border border-line p-6 w-full max-w-md">
      <div className="flex items-center gap-2 mb-4">
        <FileSignature className="w-5 h-5 text-accent" />
        <h2 className="text-base font-semibold text-foreground">{t("website.view.hero_inbox_title")}</h2>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{t("website.view.hero_inbox_empty")}</p>
      ) : (
        <ul className="space-y-2">
          {items.slice(0, 4).map((item) => (
            <li key={item.party_id}>
              <Link
                href={`/apps/documents/inbox/${item.party_id}`}
                className="block rounded-lg border border-line hover:border-accent hover:bg-accent-soft px-4 py-3"
              >
                <div className="text-sm font-semibold text-foreground">{item.title}</div>
                <div className="text-xs text-muted">
                  {item.issuer_name}
                  {" · "}
                  {item.state === "invited" ? t("website.view.hero_inbox_new") : t("website.view.hero_inbox_opened")}
                </div>
              </Link>
            </li>
          ))}
          {items.length > 4 ? (
            <li className="text-xs text-muted pt-1">
              <Link href="/apps/documents/inbox" className="hover:underline">
                +{items.length - 4} {t("website.view.hero_inbox_more")}
              </Link>
            </li>
          ) : null}
        </ul>
      )}
    </div>
  );
}
