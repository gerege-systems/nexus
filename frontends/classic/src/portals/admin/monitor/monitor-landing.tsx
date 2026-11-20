"use client";

import { EidButtonFace } from "@/shared/eid-button";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { BrandAccent } from "@/shared/brand-accent";
import LanguageSwitcher from "@/shell/language-switcher";
import { openOperatorSignIn } from "@/portals/admin/console/operator-card";
import { DoorSignIn } from "@/portals/admin/console/console-landing";
import { Glyph, I, Tag, Tick, min, useSay, type Tone } from "@/shared/landing-kit";
import { useBrand } from "@/shared/brand-context";

/**
 * The monitoring app's front door (monitoring.*), in the console door's
 * vocabulary (src/portals/admin/console/ConsoleLanding): what it shows, and the operators'
 * way in at its foot — the console's own form and session, so an operator signs
 * in here with the account they use there.
 *
 * Every claim is the code's: the series are the API's named list
 * (backend/internal/console/observability/series.go), read from Prometheus by
 * the server, never by the browser.
 */
// eidOn: the console signs operators in with e-ID (the popup over this page
// holds the widget, so eid itself is null here) — its buttons are e-ID's then.
export default function MonitorLanding({ eid, form, eidOn = false }: { eid: ReactNode; form: ReactNode; eidOn?: boolean }) {
  const say = useSay();
  const brand = useBrand();
  const host = typeof window === "undefined" ? "" : window.location.host;

  const views: { tone: Tone; icon: string; path: string; title: string; text: string }[] = [
    {
      tone: "blue",
      icon: I.gauge,
      path: "/monitoring",
      title: say("Тойм", "Overview"),
      text: say(
        "Хүсэлт/сек, алдааны хувь, p95, идэвхтэй дохио — дөрвөн тоо, хугацааны графиктай.",
        "Requests a second, error rate, p95 and what is alerting — four numbers, with their lines over time.",
      ),
    },
    {
      tone: "violet",
      icon: I.pulse,
      path: "/monitoring/api",
      title: "API",
      text: say(
        "Хариултын төлөвөөр (2xx, 4xx, 5xx) хүсэлт, хоцрогдол — нэг цонхонд.",
        "Requests by answer (2xx, 4xx, 5xx) and latency, over one window.",
      ),
    },
    {
      tone: "teal",
      icon: I.link,
      path: "/monitoring/external",
      title: say("Гадаад системүүд", "External systems"),
      text: say(
        "e-ID, e-sign, AI — систем бүрийн алдаа ба p95, тус бүр өөрийн шугамаар.",
        "e-ID, e-sign, AI — each system's errors and p95, each its own line.",
      ),
    },
    {
      tone: "amber",
      icon: I.servers,
      path: "/monitoring/infra",
      title: say("Дэд бүтэц", "Infrastructure"),
      text: say(
        "CPU, санах ой, диск, өгөгдлийн сангийн холболт — босготойгоо.",
        "CPU, memory, disk and database connections — against their thresholds.",
      ),
    },
    {
      tone: "red",
      icon: I.bell,
      path: "/monitoring/alerts",
      title: say("Дохио", "Alerts"),
      text: say(
        "Alertmanager юу дуугарч байгааг, хэзээнээс, чимээгүйлсэн эсэхтэй нь.",
        "What Alertmanager is firing, since when, and whether it was silenced.",
      ),
    },
  ];
  const ranges = ["15m", "1h", "6h", "24h", "7d"];

  return (
    <BrandAccent className="lx cp-door">
      <div id="top">
        <header className="lx-nav">
          <div className="lx-nav__bar">
            <a href="#top" className="lx-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logoUrl} alt="" width={36} height={36} />
              <span>{brand.name}</span>
              <span className="lx-chip lx-chip--tiny t-teal cp-door__chip">{say("Мониторинг", "Monitoring")}</span>
            </a>
            <nav className="lx-nav__links" aria-label={say("Үндсэн цэс", "Main menu")}>
              <a href="#views">{say("Юу харуулах", "What it shows")}</a>
              <a href="#data">{say("Өгөгдөл", "Data")}</a>
            </nav>
            <div className="lx-nav__actions">
              <span className="lx-lang">
                <LanguageSwitcher />
              </span>
              {eid || eidOn ? (
                <button type="button" className="eid-btn eid-btn--compact" onClick={openOperatorSignIn}>
                  <EidButtonFace label={say("Консолоор нэвтрэх", "Sign in with the console")} />
                </button>
              ) : (
                <button type="button" className="lx-pill lx-pill--accent lx-pill--icon" onClick={openOperatorSignIn}>
                  <span aria-hidden="true">
                    <Glyph d={I.lock} size={18} width={2.2} />
                  </span>
                  {say("Консолоор нэвтрэх", "Sign in with the console")}
                </button>
              )}
            </div>
          </div>
        </header>

        <main>
          <section className="cp-hero" aria-labelledby="mon-hero-title">
            <div className="lx-col cp-hero__copy">
              <span className="lx-proof cp-hero__proof">
                <span className="lx-proof__mark t-teal" aria-hidden="true">
                  <Glyph d={I.pulse} size={16} width={2.4} />
                </span>
                {host ? `${host} · ` : ""}
                {say("Платформын мониторинг", "Platform monitoring")}
              </span>
              <h1 id="mon-hero-title">
                {say("Платформын пульс —", "The platform's pulse,")}
                <br />
                <em>{say("нэг дэлгэцэнд.", "on one screen.")}</em>
              </h1>
              <p className="lx-hero__lede">
                {say(
                  "API-ийн ачаалал, алдаа, хоцрогдол, гадаад системүүд, дэд бүтэц, дохио — хугацааны графикаар. Консолын операторын данс, консолын нэвтрэлт.",
                  "API load, errors and latency, the external systems, the infrastructure and the alerts — over time. The console's operator accounts, the console's sign-in.",
                )}
              </p>
              <div className="cp-hero__cta">
                {eid || eidOn ? (
                  <button type="button" className="eid-btn" onClick={openOperatorSignIn}>
                    <EidButtonFace label={say("Консолоор нэвтрэх", "Sign in with the console")} />
                  </button>
                ) : (
                  <button type="button" className="lx-pill lx-pill--accent lx-pill--large" onClick={openOperatorSignIn}>
                    {say("Консолоор нэвтрэх", "Sign in with the console")} <ArrowRight aria-hidden="true" />
                  </button>
                )}
                <a href="#views" className="lx-pill lx-pill--light lx-pill--large">
                  {say("Юу харуулах вэ", "What it shows")}
                </a>
              </div>
              <ul className="lx-hero__ticks cp-hero__ticks">
                <li>
                  <Tick tone="teal" />
                  {say("Prometheus-ээс", "From Prometheus")}
                </li>
                <li>
                  <Tick tone="amber" />
                  {say("Консолын нэвтрэлт", "The console's sign-in")}
                </li>
                <li>
                  <Tick tone="blue" />
                  {say("Минут тутам шинэчлэгдэнэ", "Refreshed every minute")}
                </li>
              </ul>
            </div>
            <MonitorMock />
          </section>

          <section className="lx-s" id="views" aria-labelledby="mon-views-title">
            <div className="lx-center">
              <Tag tone="teal">{say("ЮУ ХАРУУЛАХ ВЭ", "WHAT IT SHOWS")}</Tag>
              <h2 className="lx-h2" id="mon-views-title">
                {say("Тоо биш — ", "Not a number — ")}
                <em>{say("хандлага", "a trend")}</em>
              </h2>
              <p className="lx-p">
                {say(
                  "Консолын эрүүл мэндийн хуудас «одоо» гэж хэлдэг; энд «хэзээнээс, хэр удаан» гэдгийг харна.",
                  "The console's health page says now; here you see since when, and for how long.",
                )}
              </p>
            </div>
            <div className="lx-grid lx-grid--even" style={min("260px")}>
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

          <section className="lx-s lx-s--band" id="data" aria-labelledby="mon-data-title">
            <div className="lx-band lx-band--row t-teal cp-trust">
              <div className="lx-col" style={{ flex: "1 1 400px" }}>
                <Tag tone="teal" card>
                  {say("ӨГӨГДӨЛ", "DATA")}
                </Tag>
                <h2 className="lx-h2" id="mon-data-title">
                  {say("Хөтөч Prometheus-тэй ", "The browser never talks ")}
                  <em>{say("ярихгүй", "to Prometheus")}</em>
                </h2>
                <p className="lx-p">
                  {say(
                    "Сервер нэрлэсэн цувааг (rps, p95, cpu…) өөрийн query-ээр уншиж буцаана — хөтчөөс PromQL ирэхгүй, Prometheus интернэтэд гарахгүй.",
                    "The server reads named series (rps, p95, cpu…) with its own queries — no PromQL comes from the browser, and Prometheus stays off the internet.",
                  )}
                </p>
                <span className="lx-wrap">
                  {ranges.map((range) => (
                    <span key={range} className="lx-chip lx-mono">
                      {range}
                    </span>
                  ))}
                </span>
              </div>
              <div className="cp-tx" style={{ flex: "1 1 480px" }}>
                <div className="cp-tx__head lx-mono">GET /api/platform/v1/metrics/series</div>
                <div className="cp-tx__body">
                  <span className="t-blue">
                    <b className="lx-mono">names</b>rps, error_rate, p95, cpu
                  </span>
                  <span className="t-teal">
                    <b className="lx-mono">range</b>1h · {say("алхам 60с", "step 60s")}
                  </span>
                  <span className="cp-tx__commit lx-mono">
                    {say("операторын session — консолын хост", "operator session — the console's host")}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <DoorSignIn
            eid={eid}
            form={form}
            title={
              <>
                {say("Платформын пульсыг", "Ready to read")}
                <br />
                <em>{say("харах уу?", "the platform's pulse?")}</em>
              </>
            }
            lede={say(
              "Консолын операторын данс, ижил TOTP. Нэвтэрмэгц таны үүрэг юуг харж болохыг шийднэ.",
              "The console's operator account, the same TOTP. Once you are in, your role decides what you may see.",
            )}
          />
        </main>

        <footer className="lx-footer">
          <div className="lx-footer__bottom cp-door__foot">
            <span>
              © 2026 Gerege Systems LLC · {brand.name} {say("Мониторинг", "Monitoring")}
            </span>
            <span className="lx-wrap lx-mono">{host ? <span>{host}</span> : null}</span>
          </div>
        </footer>
      </div>
    </BrandAccent>
  );
}

/** The app itself, drawn: four tiles and a line. Decorative. */
function MonitorMock() {
  const say = useSay();
  const tiles: [string, string, Tone][] = [
    [say("Хүсэлт/сек", "Requests/s"), "128.4", "blue"],
    [say("Алдаа", "Errors"), "0.42%", "teal"],
    ["p95", "312 ms", "violet"],
  ];
  return (
    <div className="cp-mock" aria-hidden="true">
      <div className="cp-mock__main" style={{ gridColumn: "1 / -1" }}>
        <span className="lx-spread">
          <b className="lx-b16">{say("Тойм · 1 цаг", "Overview · 1 hour")}</b>
          <span className="cp-mock__ok t-teal">
            <i className="lx-dot" />
            {say("Хэвийн", "Healthy")}
          </span>
        </span>
        <div className="cp-mock__tiles">
          {tiles.map(([label, value, tone]) => (
            <span key={label} className={`t-${tone}`}>
              <small>{label}</small>
              <b>{value}</b>
            </span>
          ))}
        </div>
        <svg viewBox="0 0 320 90" width="100%" height="90" role="presentation">
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            className="t-blue"
            style={{ color: "var(--tone-fg, currentColor)" }}
            points="0,60 20,55 40,58 60,40 80,45 100,30 120,38 140,35 160,50 180,42 200,25 220,30 240,22 260,35 280,28 300,32 320,20"
          />
        </svg>
      </div>
    </div>
  );
}
