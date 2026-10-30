"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { BrandAccent } from "@/shared/brand-accent";
import LanguageSwitcher from "@/shell/language-switcher";
import { Glyph, I, Tag, Tick, min, useSay, type Tone } from "@/shared/landing-kit";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";

/**
 * The console's front door (admin.*): what the console does, drawn in the
 * public site's 2026-10 vocabulary (app/landing.css, src/features/landing/kit),
 * and the way in at its foot.
 *
 * Every claim is the code's: the first-run checklist the wizard and the
 * "open the site" switch both read, the four roles and fifteen capabilities,
 * the audit row written in the same transaction as the change. The drawing in
 * the hero is decorative and names no real organisation.
 *
 * Signing in is the caller's (src/features/console/Console.tsx SignIn): it hands over
 * the password form and, where the server has eID, the eID widget drawn
 * inline; this page draws the card they sit in — two tabs, or the password
 * alone when there is no eID.
 */
export default function ConsoleLanding({
  eid,
  form,
}: {
  // The eID widget drawn inline, or nothing when the server has no eID. It is
  // mounted only while its tab is open, so each visit to the tab starts afresh.
  eid: ReactNode;
  form: ReactNode;
}) {
  const say = useSay();
  const brand = useBrand();
  const host = typeof window === "undefined" ? "" : window.location.host;

  const steps: { tone: Tone; where: string; title: string; text: string }[] = [
    {
      tone: "blue",
      where: "GET /checks",
      title: say("Системийн шалгалт", "System checks"),
      text: say(
        "Өгөгдлийн сан, schema, Redis, шифрлэх түлхүүр, хаягууд — ok / анхааруулга / саад.",
        "Database, schema, Redis, the encryption key, the addresses — ok, warning or blocking.",
      ),
    },
    {
      tone: "violet",
      where: "superadmin",
      title: say("Анхны оператор", "The first operator"),
      text: say(
        "Консолын анхны superadmin: нэр, хаяг, нууц үг. Хоёр дахийг шидтэн татгалзана.",
        "The console's first superadmin: name, address, password. The wizard refuses a second.",
      ),
    },
    {
      tone: "amber",
      where: "TOTP",
      title: "Authenticator",
      text: say(
        "Код зөв таарсны дараа л данс бичигдэнэ — хоёр дахь хүчин зүйлгүй оператор байхгүй.",
        "The account is written only once the code matches: there is no operator without a second factor.",
      ),
    },
    {
      tone: "sky",
      where: "/cp/config",
      title: say("eID ба нэвтрэлт", "eID and sign-in"),
      text: say(
        "eID relying party, Google, нууц үгийн таб — консолоос асаана.",
        "The eID relying party, Google, the password tab — switched on from the console.",
      ),
    },
    {
      tone: "teal",
      where: "/cp/start",
      title: say("Сайтыг нээх", "Open the site"),
      text: say(
        "Анхны байгууллага бэлэн болмогц нэг унтраалгаар нийтийн сайт нээгдэнэ.",
        "Once the first organisation is ready, one switch opens the public site.",
      ),
    },
  ];
  const features: { tone: Tone; icon: string; path: string; title: string; text: string }[] = [
    {
      tone: "blue",
      icon: I.building,
      path: "/cp/tenants",
      title: say("Байгууллагууд", "Organisations"),
      text: say(
        "Үүсгэх, түр зогсоох, сэргээх, экспортлох, хүлээх хугацааны дараа устгах, квот тавих. Анхны админыг eID QR уншуулж нэмнэ.",
        "Create, suspend, restore, export, delete after a waiting period, set quotas. The first admin is added by scanning an eID QR code.",
      ),
    },
    {
      tone: "teal",
      icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
      path: "/cp/people",
      title: say("Хүмүүс", "People"),
      text: say(
        "Суулгацын бүх данс нэг жагсаалтад: хэн нэвтэрч чадах, хэн ямар ч байгууллагад алга — зөвхөн уншина.",
        "Every account in the installation in one list: who can sign in, who belongs to no organisation — read only.",
      ),
    },
    {
      tone: "sky",
      icon: "M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z",
      path: "support",
      title: say("Тусламж", "Support"),
      text: say(
        "Түгжээ тайлах, session дуусгах, буцах холбоос илгээх — нэг хүнд, шалтгаантай нэг үйлдэл.",
        "Unlock, end sessions, send a way back in — one action, for one person, with a reason.",
      ),
    },
    {
      tone: "amber",
      icon: I.shieldTick,
      path: "/cp/operators",
      title: say("Операторууд", "Operators"),
      text: say(
        "Шинэ операторыг консол өөрөө үүсгэнэ: үүрэг, TOTP, аудит нэг транзакцад. Сервер рүү shell хэрэггүй.",
        "The console creates new operators itself: role, TOTP and audit in one transaction. No shell on the server.",
      ),
    },
    {
      tone: "violet",
      icon: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
      path: "/cp/apps",
      title: say("Апп ба каталог", "Apps and catalogue"),
      text: say(
        "Каталог хаанаас, хэзээ ирснийг харах, дахин татах. Консолын түвшний аппуудыг суулгах.",
        "See where the catalogue came from and when, fetch it again, install the console's own apps.",
      ),
    },
    {
      tone: "red",
      icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 9 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.3 14H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.6 9a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9 4.6V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z",
      path: "/cp/config",
      title: say("Тохиргоо", "Settings"),
      text: say(
        "Платформын тохиргоог deploy-гүй солино — өөрчлөлт бүрийн түүх хадгалагдана.",
        "Change the platform's settings without a deploy — every change keeps its history.",
      ),
    },
    {
      tone: "amber",
      icon: "M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7",
      path: "flags",
      title: "Feature flag",
      text: say(
        "Бүгдэд, нэг байгууллагад эсвэл хэнд ч биш. Модулийг deploy-гүй унтраах kill switch.",
        "For everyone, one organisation, or nobody. A kill switch for a module, without a deploy.",
      ),
    },
    {
      tone: "blue",
      icon: "M3 3v18h18M7 16v-5M12 16V8M17 16v-8",
      path: "/cp/ops/usage",
      title: say("Хэрэглээ ба квот", "Usage and quotas"),
      text: say(
        "Байгууллага бүр юу хэрэглэснийг өдөр бүр — график ба хүснэгтээр. Хэн хязгаараа давах гэж байгааг түрүүлж харна.",
        "What each organisation used, day by day, as charts and tables. See who is about to pass their limit before they do.",
      ),
    },
    {
      tone: "violet",
      icon: I.sparkle,
      path: "/cp/config#assistant",
      title: say("AI туслах", "AI assistant"),
      text: say(
        "Туслахын заавар ба мэдлэгийн санг нэг газраас, аудиттай. Провайдер ба түлхүүрээ тохируулна.",
        "The assistant's instructions and knowledge base in one place, audited. Choose the provider and set its key.",
      ),
    },
    {
      tone: "sky",
      icon: "M3 11l18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6",
      path: "/cp/announcements",
      title: say("Зарлал", "Announcements"),
      text: say("Платформ дээрх бүх байгууллагад хэлэх зүйлээ нэг дор.", "What to tell every organisation on the platform, in one place."),
    },
    {
      tone: "teal",
      icon: I.refresh,
      path: "/cp/ops/backups",
      title: say("Нөөц ба сэргээлт", "Backups and restores"),
      text: say(
        "Юу хадгалагдсан, хэзээ, хостоос гарсан эсэх — сэргээлтийн шалгалттай.",
        "What was kept, when, and whether it left the host — with restore checks.",
      ),
    },
    {
      tone: "teal",
      icon: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8",
      path: "/cp/ops/packages",
      title: say("Багц апп", "Package apps"),
      text: say(
        "App Store-оос суулгасан аппуудын хувилбар, төлөв. Major шинэчлэлийг зөвшөөрөх, алдаатайг дахин оролдох.",
        "Which version each App Store package runs and how it is. Approve a major update, retry a failed one.",
      ),
    },
    {
      tone: "red",
      icon: I.download,
      path: "/cp/ops/updates",
      title: say("Шинэчлэл", "Updates"),
      text: say(
        "Deploy-ийн урсгал ба цөмийн шинэчлэлийн PR-ийг (GitHub, GitLab) хараад шийднэ.",
        "Watch the deploy flow and the core's update PRs (GitHub, GitLab), and decide.",
      ),
    },
    {
      tone: "sky",
      icon: I.pulse,
      path: "/cp/ops/alerts",
      title: say("Сэрэмжлүүлэг ба хяналт", "Alerts and monitoring"),
      text: say(
        "Суулгац хэр барьж байгааг операторын нүдээр. Ажил, хуваарь, сэрэмжлүүлэг нэг дор.",
        "How the installation is holding up, through the operator's eyes. Jobs, schedules and alerts in one place.",
      ),
    },
    {
      tone: "violet",
      icon: I.link,
      path: "/cp/config#integrations",
      title: say("Холболтууд", "Connectors"),
      text: say(
        "Webhook, Төрийн гарц, Төлбөрийн гарц, REST — нэг удаа тохируулж, байгууллага бүрт харуулах эсэхийг шийднэ.",
        "Webhooks, the government gateway, the payment gateway, REST — set up once, and decide which organisations see each.",
      ),
    },
    {
      tone: "blue",
      icon: I.fingerprint,
      path: "/cp/config#signin",
      title: say("Нэвтрэлтийн арга", "Ways to sign in"),
      text: say(
        "eID relying party, Google, нэр/нууц үг — асаах, унтраах, тохируулах.",
        "The eID relying party, Google, name and password — switch on, switch off, configure.",
      ),
    },
    {
      tone: "teal",
      icon: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4",
      path: "audit",
      title: say("Аудитын бүртгэл", "The audit trail"),
      text: say(
        "Консолын бичих үйлдэл бүрийн мөр — байгууллага, аппын түүх, операторын жагсаалтаас уншина.",
        "A row for every console write — read from an organisation's history, an app's, or the operators list.",
      ),
    },
  ];
  const roles: { tone: Tone; icon: string; name: string; count: string; text: string }[] = [
    {
      tone: "red",
      icon: "M2 18h20M4 18l-1-10 5 4 4-7 4 7 5-4-1 10",
      name: "superadmin",
      count: say("бүх чадвар", "every capability"),
      text: say(
        "Устгал, deploy, операторын бүртгэл. Устгал 30 хоногийн дараа — тэр хооронд нэг товчоор буцна.",
        "Deletion, deploys, operator accounts. A deletion takes effect after 30 days, and one button undoes it until then.",
      ),
    },
    {
      tone: "amber",
      icon: I.building,
      name: "operator",
      count: say("10 чадвар", "10 capabilities"),
      text: say(
        "Байгууллага үүсгэх, зогсоох, квот, тохиргоо, flag, зарлал.",
        "Creating and suspending organisations, quotas, settings, flags, announcements.",
      ),
    },
    {
      tone: "teal",
      icon: "M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z",
      name: "support",
      count: say("4 чадвар", "4 capabilities"),
      text: say(
        "Байгууллагын дотор харж туслана, хяналттай impersonation — үүсгэж чадахгүй.",
        "Looks inside an organisation to help, with controlled impersonation — cannot create.",
      ),
    },
    {
      tone: "violet",
      icon: I.eye,
      name: "auditor",
      count: say("3 чадвар", "3 capabilities"),
      text: say(
        "Бүгдийг уншина, юу ч өөрчилж чадахгүй. Платформыг шалгагч.",
        "Reads everything, changes nothing. The platform's inspector.",
      ),
    },
  ];
  const checks = [say("Систем", "System"), say("Нэвтрэлт", "Sign-in"), say("Байгууллага", "Organisation")];

  return (
    <BrandAccent className="lx cp-door">
      <div id="top">
        <header className="lx-nav">
          <div className="lx-nav__bar">
            <a href="#top" className="lx-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logoUrl} alt="" width={36} height={36} />
              <span>{brand.name}</span>
              <span className="lx-chip lx-chip--tiny t-amber cp-door__chip">{say("Консол", "Console")}</span>
            </a>
            <nav className="lx-nav__links" aria-label={say("Үндсэн цэс", "Main menu")}>
              <a href="#features">{say("Боломж", "Features")}</a>
              <a href="#start">{say("Эхлүүлэх", "Getting started")}</a>
              <a href="#roles">{say("Үүрэг", "Roles")}</a>
              <a href="#trust">{say("Аюулгүй байдал", "Security")}</a>
            </nav>
            <div className="lx-nav__actions">
              <span className="lx-lang">
                <LanguageSwitcher />
              </span>
              <a href="#signin" className="lx-pill lx-pill--accent lx-pill--icon">
                <span aria-hidden="true">
                  <Glyph d={I.lock} size={18} width={2.2} />
                </span>
                {say("Консолд нэвтрэх", "Sign in to the console")}
              </a>
            </div>
          </div>
        </header>

        <main>
          <section className="cp-hero" aria-labelledby="cp-hero-title">
            <div className="lx-col cp-hero__copy">
              <span className="lx-proof cp-hero__proof">
                <span className="lx-proof__mark t-amber" aria-hidden="true">
                  <Glyph d={I.shield} size={16} width={2.4} />
                </span>
                {host ? `${host} · ` : ""}
                {say("Операторын консол", "The operator console")}
              </span>
              <h1 id="cp-hero-title">
                {say("Бүх суулгац —", "Every installation,")}
                <br />
                <em>{say("нэг консолоос.", "from one console.")}</em>
              </h1>
              <p className="lx-hero__lede">
                {say(
                  "Байгууллага үүсгэх, хүн олох, эрх олгох, квот, нөөц, шинэчлэл, AI, сэрэмжлүүлэг — deploy хийлгүй, сервер рүү shell нээлгүй. Өөрчлөлт бүр аудиттайгаа нэг commit-оор бичигдэнэ.",
                  "Create organisations, find people, grant access, set quotas, back up, update, configure AI and alerts — with no deploy and no shell on the server. Every change is written with its audit row in one commit.",
                )}
              </p>
              <div className="cp-hero__cta">
                <a href="#signin" className="lx-pill lx-pill--accent lx-pill--large">
                  {say("Консолд нэвтрэх", "Sign in to the console")} <ArrowRight aria-hidden="true" />
                </a>
                <a href="#features" className="lx-pill lx-pill--light lx-pill--large">
                  {say("Юу хийж чадах вэ", "What it can do")}
                </a>
              </div>
              <ul className="lx-hero__ticks cp-hero__ticks">
                <li>
                  <Tick tone="amber" />
                  {say("TOTP заавал", "TOTP required")}
                </li>
                <li>
                  <Tick tone="teal" />
                  {say("Үйлдэл бүр аудиттай", "Every action audited")}
                </li>
                <li>
                  <Tick tone="blue" />
                  {say("4 үүрэг · 15 чадвар", "4 roles · 15 capabilities")}
                </li>
              </ul>
            </div>
            <ConsoleMock />
          </section>

          <section className="lx-s" id="start" aria-labelledby="cp-start-title">
            <div className="lx-center">
              <Tag tone="amber">{say("ЭХЛҮҮЛЭХ", "GETTING STARTED")}</Tag>
              <h2 className="lx-h2" id="cp-start-title">
                {say("Хоосон серверээс ", "From an empty server ")}
                <em>{say("нээлттэй сайт хүртэл", "to an open site")}</em>
              </h2>
              <p className="lx-p">
                {say(
                  "Анхны тохиргооны шидтэн консол дээр ажиллана. Дараагийн бүх зүйл — консолоос, shell-гүй.",
                  "The first-run wizard runs in the console. Everything after it happens in the console too, with no shell.",
                )}
              </p>
            </div>
            <ol className="lx-grid lx-grid--even cp-steps" style={min("220px")}>
              {steps.map((step, index) => (
                <li key={step.where} className={`lx-tint lx-tint--fade t-${step.tone}`}>
                  <span className="lx-spread">
                    <span className="lx-num cp-steps__n">{index + 1}</span>
                    <span className="lx-mono lx-ink">{step.where}</span>
                  </span>
                  <b className="lx-b17">{step.title}</b>
                  <span className="lx-body14">{step.text}</span>
                </li>
              ))}
            </ol>
            <div className="lx-tint lx-tint--row cp-checklist t-teal">
              <span className="lx-icon">
                <Glyph d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" size={22} width={2.2} />
              </span>
              <span className="lx-stack cp-checklist__text">
                <b className="lx-b16">{say("Нэг жагсаалт, нэг хариулт", "One list, one answer")}</b>
                <span className="lx-body14">
                  {say(
                    "«Эхлүүлэх» дэлгэц ба «сайтыг нээх» унтраалга нэг жагсаалтаас уншина — дэлгэц «бэлэн» гээд унтраалга татгалзах боломжгүй.",
                    "The getting-started screen and the open-the-site switch read the same list, so the screen cannot say ready while the switch refuses.",
                  )}
                </span>
              </span>
              <span className="lx-wrap">
                {checks.map((check) => (
                  <span key={check} className="lx-chip">
                    ✓ {check}
                  </span>
                ))}
                <span className="lx-chip lx-chip--white t-grey">{say("AI · заавал биш", "AI · optional")}</span>
              </span>
            </div>
          </section>

          <section className="lx-s" id="features" aria-labelledby="cp-features-title">
            <div className="lx-center">
              <Tag>{say("КОНСОЛ ЮУ ХИЙДЭГ ВЭ", "WHAT THE CONSOLE DOES")}</Tag>
              <h2 className="lx-h2" id="cp-features-title">
                {say("Deploy-гүй, shell-гүй — ", "No deploy, no shell — ")}
                <em>{say("бүгд дэлгэцээс", "all from the screen")}</em>
              </h2>
            </div>
            <div className="lx-grid lx-grid--even" style={min("280px")}>
              {features.map((feature) => (
                <div key={feature.path} className={`lx-box cp-feature t-${feature.tone}`}>
                  <span className="lx-spread">
                    <span className="lx-icon lx-icon--lift">
                      <Glyph d={feature.icon} size={22} />
                    </span>
                    <span className="lx-chip lx-chip--flat lx-mono">{feature.path}</span>
                  </span>
                  <b className="lx-b17">{feature.title}</b>
                  <span className="lx-body14">{feature.text}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="lx-s lx-s--band" id="trust" aria-labelledby="cp-trust-title">
            <div className="lx-band lx-band--row t-amber cp-trust">
              <div className="lx-col" style={{ flex: "1 1 400px" }}>
                <Tag tone="amber" card>
                  {say("АУДИТ", "AUDIT")}
                </Tag>
                <h2 className="lx-h2" id="cp-trust-title">
                  {say("Өөрчлөлт ба түүний аудит —", "A change and its audit —")}
                  <br />
                  <em>{say("нэг commit", "one commit")}</em>
                </h2>
                <p className="lx-p">
                  {say(
                    "Консолын бичих үйлдэл бүр аудитын мөртэйгөө нэг транзакцад орно. Аудит бичигдэхгүй бол өөрчлөлт ч болохгүй — «мартсан» лог гэж байхгүй.",
                    "Every console write goes into one transaction with its audit row. If the audit is not written, neither is the change — there is no such thing as a forgotten log.",
                  )}
                </p>
                <span className="lx-wrap">
                  {[
                    say("Байгууллагын түүх", "Organisation history"),
                    say("Аппын түүх", "App history"),
                    say("Тохиргооны түүх", "Settings history"),
                    say("Операторын жагсаалт", "Operators list"),
                  ].map((chip) => (
                    <span key={chip} className="lx-chip">
                      {chip}
                    </span>
                  ))}
                </span>
              </div>
              <div className="cp-tx" style={{ flex: "1 1 480px" }}>
                <div className="cp-tx__head lx-mono">BEGIN · {say("нэг транзакц", "one transaction")}</div>
                <div className="cp-tx__body">
                  <span className="t-blue">
                    <b className="lx-mono">UPDATE</b>
                    {say("Байгууллагын квот → шинэ утга", "Organisation quota → new value")}
                  </span>
                  <span className="t-teal">
                    <b className="lx-mono">INSERT</b>
                    {say("Аудит: хэн · юу · хэзээ", "Audit: who · what · when")}
                  </span>
                  <span className="cp-tx__commit lx-mono">COMMIT — {say("хоёулаа, эсвэл аль нь ч биш", "both, or neither")}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="lx-s" id="roles" aria-labelledby="cp-roles-title">
            <div className="lx-center">
              <Tag tone="violet">{say("ҮҮРЭГ", "ROLES")}</Tag>
              <h2 className="lx-h2" id="cp-roles-title">
                {say("Шат биш — ", "Not a ladder — ")}
                <em>{say("хариуцлага", "responsibilities")}</em>
              </h2>
              <p className="lx-p">
                {say(
                  "4 үүрэг, 15 чадвар, нэг хүснэгт. Шинэ операторыг консол өөрөө үүсгэнэ — сервер рүү shell өгөхгүй.",
                  "4 roles, 15 capabilities, one table. The console creates new operators itself — nobody is given a shell on the server.",
                )}
              </p>
            </div>
            <div className="lx-grid lx-grid--even" style={min("260px")}>
              {roles.map((role) => (
                <div key={role.name} className={`lx-tint lx-tint--fade lx-tint--24 t-${role.tone}`}>
                  <span className="lx-spread">
                    <span className="lx-icon">
                      <Glyph d={role.icon} size={22} />
                    </span>
                    <span className="lx-chip lx-chip--white lx-chip--tiny lx-chip--flat">{role.count}</span>
                  </span>
                  <b className="lx-mono cp-role__name">{role.name}</b>
                  <span className="lx-body14">{role.text}</span>
                </div>
              ))}
            </div>
          </section>

          <DoorSignIn
            eid={eid}
            form={form}
            title={
              <>
                {say("Платформоо удирдахад", "Ready to run")}
                <br />
                <em>{say("бэлэн үү?", "the platform?")}</em>
              </>
            }
            lede={say(
              "Хэрэглэгчийн нэвтрэлтээс тусдаа хаалга. Нэвтэрмэгц таны үүрэг юуг харж, юуг өөрчилж болохыг шийднэ.",
              "A door apart from the users' sign-in. Once you are in, your role decides what you may see and what you may change.",
            )}
          />
        </main>

        <footer className="lx-footer">
          <div className="lx-footer__bottom cp-door__foot">
            <span>
              © 2026 Gerege Systems LLC · {brand.name} {say("Консол", "Console")}
            </span>
            <span className="lx-wrap lx-mono">
              {host ? <span>{host}</span> : null}
              {brand.docsUrl ? (
                <a href={brand.docsUrl} target="_blank" rel="noopener noreferrer">
                  {new URL(brand.docsUrl).host}
                </a>
              ) : null}
              <a href="mailto:security@gerege.mn">security@gerege.mn</a>
            </span>
          </div>
        </footer>
      </div>
    </BrandAccent>
  );
}

/** The console itself, drawn: its menu, the health tiles, a few organisations. Decorative. */
function ConsoleMock() {
  const say = useSay();
  const menu: [string, string[]][] = [
    [
      say("ПЛАТФОРМ", "PLATFORM"),
      [say("Хянах самбар", "Dashboard"), say("Байгууллагууд", "Organisations"), say("Хүмүүс", "People"), say("Апп", "Apps")],
    ],
    ["OPS", [say("Сэрэмжлүүлэг", "Alerts"), say("Нөөц", "Backups"), say("Шинэчлэл", "Updates")]],
    [say("ТОХИРГОО", "SETTINGS"), [say("Нэвтрэлт", "Sign-in"), "AI"]],
  ];
  const orgs: [string, number, Tone, boolean][] = [
    [say("Байгууллага A", "Organisation A"), 62, "blue", true],
    [say("Байгууллага B", "Organisation B"), 88, "amber", true],
    [say("Байгууллага C", "Organisation C"), 24, "blue", false],
  ];
  return (
    <div className="cp-mock" aria-hidden="true">
      <div className="cp-mock__menu">
        {menu.map(([group, items], g) => (
          <span key={group} className="cp-mock__group">
            <small>{group}</small>
            {items.map((item, i) => (
              <span key={item} className={g === 0 && i === 0 ? "is-on" : undefined}>
                {item}
              </span>
            ))}
          </span>
        ))}
      </div>
      <div className="cp-mock__main">
        <span className="lx-spread">
          <b className="lx-b16">{say("Платформын эрүүл мэнд", "Platform health")}</b>
          <span className="cp-mock__ok t-teal">
            <i className="lx-dot" />
            {say("Хэвийн", "Healthy")}
          </span>
        </span>
        <div className="cp-mock__tiles">
          <span className="t-blue">
            <small>{say("Байгууллага", "Organisations")}</small>
            <i />
          </span>
          <span className="t-teal">
            <small>{say("Сүүлийн нөөц", "Last backup")}</small>
            <b>03:15</b>
          </span>
          <span className="t-amber">
            <small>{say("Сэрэмжлүүлэг", "Alerts")}</small>
            <i />
          </span>
        </div>
        <div className="cp-mock__table">
          <span className="cp-mock__row cp-mock__row--head">
            <span>{say("БАЙГУУЛЛАГА", "ORGANISATION")}</span>
            <span>{say("КВОТ", "QUOTA")}</span>
            <span>{say("ТӨЛӨВ", "STATUS")}</span>
          </span>
          {orgs.map(([name, used, tone, active]) => (
            <span key={name} className="cp-mock__row">
              <b>{name}</b>
              <span className={`cp-mock__bar t-${tone}`}>
                <i style={{ width: `${used}%` }} />
              </span>
              <span className={`lx-chip lx-chip--tiny lx-chip--flat t-${active ? "teal" : "amber"}`}>
                {active ? say("Идэвхтэй", "Active") : say("Зогссон", "Suspended")}
              </span>
            </span>
          ))}
        </div>
        <span className="cp-mock__note t-teal">
          <Glyph d={I.tick} size={14} width={2.4} />
          {say("Квот өөрчлөгдлөө — аудитад бичигдсэн", "Quota changed — written to the audit")}
        </span>
      </div>
    </div>
  );
}

/**
 * The operators' way in, as a band: what this door is, and the card the form
 * (and, where there is one, the eID widget) sits in — two tabs, or the form
 * alone. Shared by the console's door and the monitoring app's
 * (src/features/monitor/MonitorLanding).
 */
export function DoorSignIn({ eid, form, title, lede }: { eid: ReactNode; form: ReactNode; title: ReactNode; lede: ReactNode }) {
  const say = useSay();
  const { t } = useI18n();
  const [tab, setTab] = useState<"password" | "eid">("password");
  const host = typeof window === "undefined" ? "" : window.location.host;
  return (
    <section className="lx-s lx-s--band" id="signin" aria-labelledby="cp-signin-title">
      <div className="cp-signin">
        <svg className="cp-signin__mark" aria-hidden="true" width="460" height="460" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="30" fill="none" stroke="#fff" strokeWidth="1" />
          <circle cx="32" cy="32" r="19" fill="none" stroke="#fff" strokeWidth="1" />
          <circle cx="32" cy="32" r="7" fill="#fff" />
          <circle cx="32" cy="10.5" r="4.6" fill="#fff" />
          <circle cx="50.2" cy="42" r="4.6" fill="#fff" />
          <circle cx="13.8" cy="42" r="4.6" fill="#fff" />
        </svg>
        <div className="cp-signin__copy">
          <span className="cp-signin__only">
            <i />
            {say("ЗӨВХӨН ОПЕРАТОРУУДАД", "OPERATORS ONLY")}
          </span>
          <h2 className="lx-h2 lx-h2--md" id="cp-signin-title">
            {title}
          </h2>
          <p className="lx-cta__lede">{lede}</p>
          <ul className="cp-signin__list">
            <li>
              <span aria-hidden="true">
                <Glyph size={16} width={2.2}>
                  <rect x="6" y="2" width="12" height="20" rx="2.5" />
                  <path d="M9 8h6M9 12h6" />
                </Glyph>
              </span>
              {say("Хоёр дахь хүчин зүйл (TOTP) заавал", "A second factor (TOTP), always")}
            </li>
            <li>
              <span aria-hidden="true">
                <Glyph d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2" size={16} width={2.2} />
              </span>
              {say("8 цагийн session — тусдаа cookie", "An 8-hour session — a cookie of its own")}
            </li>
            <li>
              <span aria-hidden="true">
                <Glyph d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4" size={16} width={2.2} />
              </span>
              {say("Нэвтрэлт, үйлдэл бүр аудитад", "Every sign-in and action in the audit")}
            </li>
          </ul>
        </div>

        <div className="cp-card">
          <span className="lx-headrow">
            <span className="lx-icon lx-icon--soft t-amber">
              <Glyph d={I.shield} size={22} />
            </span>
            <span>
              <b className="lx-b18">{t("cp.login.title")}</b>
              {host ? <span className="lx-mono cp-card__host">{host}</span> : null}
            </span>
          </span>
          {eid ? (
            <div className="cp-tabs" role="tablist" aria-label={say("Нэвтрэх арга", "Way to sign in")}>
              <button
                type="button"
                role="tab"
                id="cp-tab-password"
                aria-controls="cp-panel"
                aria-selected={tab === "password"}
                onClick={() => setTab("password")}
              >
                {say("Нууц үг + TOTP", "Password + TOTP")}
              </button>
              <button
                type="button"
                role="tab"
                id="cp-tab-eid"
                aria-controls="cp-panel"
                aria-selected={tab === "eid"}
                onClick={() => setTab("eid")}
              >
                eID Mongolia
              </button>
            </div>
          ) : null}
          <div id="cp-panel" {...(eid ? { role: "tabpanel", "aria-labelledby": tab === "eid" ? "cp-tab-eid" : "cp-tab-password" } : {})}>
            {eid && tab === "eid" ? <div className="cp-card__eid">{eid}</div> : form}
          </div>
          <span className="cp-card__foot t-teal">
            <Glyph d={I.shield} size={14} width={2.4} />
            {say(
              "Энэ хаалга хэрэглэгчийн нэвтрэлтээс тусдаа · оролдлого бүр бүртгэгдэнэ",
              "This door is apart from the users' sign-in · every attempt is recorded",
            )}
          </span>
        </div>
      </div>
    </section>
  );
}
