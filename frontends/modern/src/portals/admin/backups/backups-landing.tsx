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
 * The backups app's front door (backups.*), in the console door's vocabulary,
 * as the monitoring app's and the data warehouse's are: what it shows, and the
 * console's own sign-in at its foot. Every claim is the code's: the history is
 * the console's /backups, the 30-day rule is the health screen's.
 */
// eidOn: the console signs operators in with e-ID (the popup over this page
// holds the widget, so eid itself is null here) — its buttons are e-ID's then.
export default function BackupsLanding({ eid, form, eidOn = false }: { eid: ReactNode; form: ReactNode; eidOn?: boolean }) {
  const say = useSay();
  const brand = useBrand();
  const host = typeof window === "undefined" ? "" : window.location.host;

  const views: { tone: Tone; icon: string; path: string; title: string; text: string }[] = [
    {
      tone: "teal",
      icon: I.database,
      path: "/backups",
      title: say("Тойм", "Overview"),
      text: say(
        "Сүүлийн нөөц хэзээ, хэр том, амжилттай эсэх — шөнө бүрийн хэмжээ хугацааны графикаар.",
        "When the last backup ran, how big, whether it worked — each night's size over time.",
      ),
    },
    {
      tone: "blue",
      icon: I.refresh,
      path: "/backups/history",
      title: say("Түүх", "History"),
      text: say(
        "Нөөц, сэргээлтийн туршилт бүр: хэзээ, хэр удаан, хэр том, ямар үр дүнтэй.",
        "Every backup and restore test: when, how long, how big, and how it ended.",
      ),
    },
    {
      tone: "amber",
      icon: I.shieldTick,
      path: "/backups/restore",
      title: say("Сэргээлт", "Restores"),
      text: say(
        "Сэргээж үзээгүй нөөц бол найдвар. 30 хоногоос хэтэрвэл анхааруулна; хийсэн туршилтаа энд бүртгэнэ.",
        "A backup never restored is a hope. Past 30 days it warns; record the test you just ran here.",
      ),
    },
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
              <span className="lx-chip lx-chip--tiny t-teal cp-door__chip">{say("Нөөцлөлт", "Backups")}</span>
            </a>
            <nav className="lx-nav__links" aria-label={say("Үндсэн цэс", "Main menu")}>
              <a href="#views">{say("Юу харуулах", "What it shows")}</a>
              <a href="#rule">{say("Дүрэм", "The rule")}</a>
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
                <button type="button" className="lx-pill lx-pill--primary lx-pill--icon" onClick={openOperatorSignIn}>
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
          <section className="cp-hero" aria-labelledby="bk-hero-title">
            <div className="lx-col cp-hero__copy">
              <span className="lx-proof cp-hero__proof">
                <span className="lx-proof__mark t-teal" aria-hidden="true">
                  <Glyph d={I.database} size={16} width={2.4} />
                </span>
                {host ? `${host} · ` : ""}
                {say("Нөөцлөлт ба сэргээлт", "Backups and restores")}
              </span>
              <h1 id="bk-hero-title">
                {say("Нөөц байгаа юу —", "Is there a backup,")}
                <br />
                <em>{say("сэргээж болох уу?", "and does it restore?")}</em>
              </h1>
              <p className="lx-hero__lede">
                {say(
                  "Шөнө бүрийн нөөц, түүний хэмжээ, амжилт, сүүлд сэргээж үзсэн огноо — нэг дэлгэцэнд. Консолын операторын данс, консолын нэвтрэлт.",
                  "Each night's backup, its size and outcome, and when one was last restored — on one screen. The console's operator accounts, the console's sign-in.",
                )}
              </p>
              <div className="cp-hero__cta">
                {eid || eidOn ? (
                  <button type="button" className="eid-btn" onClick={openOperatorSignIn}>
                    <EidButtonFace label={say("Консолоор нэвтрэх", "Sign in with the console")} />
                  </button>
                ) : (
                  <button type="button" className="lx-pill lx-pill--primary lx-pill--large" onClick={openOperatorSignIn}>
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
                  {say("Шөнө бүр", "Every night")}
                </li>
                <li>
                  <Tick tone="amber" />
                  {say("30 хоногийн сэргээлтийн дүрэм", "The 30-day restore rule")}
                </li>
                <li>
                  <Tick tone="blue" />
                  {say("Консолын нэвтрэлт", "The console's sign-in")}
                </li>
              </ul>
            </div>
            <BackupsMock />
          </section>

          <section className="lx-s" id="views" aria-labelledby="bk-views-title">
            <div className="lx-center">
              <Tag tone="teal">{say("ЮУ ХАРУУЛАХ ВЭ", "WHAT IT SHOWS")}</Tag>
              <h2 className="lx-h2" id="bk-views-title">
                {say("Нөөц биш — ", "Not a backup — ")}
                <em>{say("сэргээлт", "a restore")}</em>
              </h2>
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

          <section className="lx-s lx-s--band" id="rule" aria-labelledby="bk-rule-title">
            <div className="lx-band lx-band--row t-amber cp-trust">
              <div className="lx-col" style={{ flex: "1 1 400px" }}>
                <Tag tone="amber" card>
                  {say("ДҮРЭМ", "THE RULE")}
                </Tag>
                <h2 className="lx-h2" id="bk-rule-title">
                  {say("26 цаг, ", "26 hours, ")}
                  <em>{say("30 хоног", "30 days")}</em>
                </h2>
                <p className="lx-p">
                  {say(
                    "Сүүлийн нөөц 26 цагаас хуучин бол нэг шөнө алгассан гэсэн үг. Сүүлийн сэргээлтийн туршилт 30 хоногоос хуучин бол консолын эрүүл мэндийн хуудас ч анхааруулна.",
                    "A last backup older than 26 hours means a night was missed. A last restore test older than 30 days is one the console's health page warns about too.",
                  )}
                </p>
              </div>
              <div className="cp-tx" style={{ flex: "1 1 480px" }}>
                <div className="cp-tx__head lx-mono">GET /api/platform/v1/backups</div>
                <div className="cp-tx__body">
                  <span className="t-teal">
                    <b className="lx-mono">backup</b>
                    {say("03:00 · 2.4 GB · амжилттай", "03:00 · 2.4 GB · ok")}
                  </span>
                  <span className="t-amber">
                    <b className="lx-mono">restore_test</b>
                    {say("staging-д сэргээв", "restored to staging")}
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
                {say("Нөөцөө", "Ready to check")}
                <br />
                <em>{say("шалгах уу?", "the backups?")}</em>
              </>
            }
            lede={say(
              "Консолын операторын данс, ижил TOTP. Сэргээлтийн туршилт бүртгэх нь консол дахь шиг эрхтэй.",
              "The console's operator account, the same TOTP. Recording a restore test takes the same right it does in the console.",
            )}
          />
        </main>

        <footer className="lx-footer">
          <div className="lx-footer__bottom cp-door__foot">
            <span>
              © 2026 Gerege Systems LLC · {brand.name} {say("Нөөцлөлт", "Backups")}
            </span>
            <span className="lx-wrap lx-mono">{host ? <span>{host}</span> : null}</span>
          </div>
        </footer>
      </div>
    </BrandAccent>
  );
}

/** The app itself, drawn: three tiles and the nights. Decorative. */
function BackupsMock() {
  const say = useSay();
  const tiles: [string, string, Tone][] = [
    [say("Сүүлийн нөөц", "Last backup"), "03:00", "teal"],
    [say("Хэмжээ", "Size"), "2.4 GB", "blue"],
    [say("Сэргээлт", "Restore"), say("12 хоног", "12 days"), "amber"],
  ];
  const nights = [62, 64, 63, 66, 65, 68, 67, 70, 69, 72, 71, 74, 73, 76];
  return (
    <div className="cp-mock" aria-hidden="true">
      <div className="cp-mock__main" style={{ gridColumn: "1 / -1" }}>
        <span className="lx-spread">
          <b className="lx-b16">{say("Тойм · 14 шөнө", "Overview · 14 nights")}</b>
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
        <div className="cp-mock__table" style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 80 }}>
          {nights.map((height, index) => (
            <span
              key={index}
              className="t-teal"
              style={{ flex: 1, height: `${height}%`, borderRadius: 4, background: "var(--tone-fg)", opacity: 0.75 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
