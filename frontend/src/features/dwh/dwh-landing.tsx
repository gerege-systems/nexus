"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

import { BrandAccent } from "@/shared/brand-accent";
import LanguageSwitcher from "@/shell/language-switcher";
import { Glyph, I, Tag, Tick, useSay, type Say, type Tone } from "@/shared/landing-kit";
import { useBrand } from "@/shared/brand-context";
import { consoleAPI } from "@/features/console/api";
import "./dwh-landing.css";

/**
 * The data warehouse's front door (reports.*), in the console door's
 * vocabulary, as the monitoring app's is (src/features/monitor/MonitorLanding):
 * the app drawn in a window, a question walked to its table, the marts, the
 * guard rails, and the console's own sign-in at its foot.
 *
 * Every claim is the code's: the marts are migration 00166's, loaded by
 * backend/internal/console/dwh (dwh.go: hourly, ten minutes a load, DELETE +
 * INSERT in a transaction per mart, max for readings); the AI's SQL runs as in
 * ask.go (read only, gerege_nexus_dwh_reader, 5s, a subquery, 200 rows, 2000
 * characters); who may do what is the capability table in operator/operator.
 * The numbers in the drawings are examples and say so.
 */
export default function DwhLanding({ eid, form }: { eid: ReactNode; form: ReactNode }) {
  const say = useSay();
  const brand = useBrand();
  const host = typeof window === "undefined" ? "" : window.location.host;

  const views: { tone: Tone; icon: string; path: string; title: string; text: string; points: string[]; who: string }[] = [
    {
      tone: "blue",
      icon: I.chart,
      path: "/dwh",
      title: say("BI самбар", "BI dashboard"),
      text: say("Платформын нүүр царай нэг дэлгэцэнд — тоо, шугам, жагсаалт.", "The platform at a glance — numbers, lines and lists."),
      points: [
        say("Байгууллага, идэвхтэй, хүмүүс, үйлдэл", "Organisations, active, people, actions"),
        say("30 хоногийн өдрийн үйлдэл, 90 хоногийн шинэ хүн", "30 days of daily actions, 90 days of new people"),
        say("Топ 10 байгууллага, энэ сарын хэрэглээ", "The top 10 organisations, this month's usage"),
      ],
      who: say("Бүх оператор", "Every operator"),
    },
    {
      tone: "violet",
      icon: I.sparkle,
      path: "/dwh/ask",
      title: say("AI асуулт", "Ask AI"),
      text: say(
        "Асуултаа үгээр бич — AI нэг SELECT бичиж, тайлбар ба мөрүүдийг гаргана.",
        "Ask in words — the AI writes one SELECT and returns its account and the rows.",
      ),
      points: [
        say("SQL үргэлж ил харагдана", "The SQL is always on screen"),
        say("2000 тэмдэгт хүртэл, ⌘+Enter", "Up to 2000 characters, ⌘+Enter"),
        say("Консолын Тохиргоо → AI-д сонгосон загвар", "The model chosen in the console's Settings → AI"),
      ],
      who: say("Бүх оператор", "Every operator"),
    },
    {
      tone: "teal",
      icon: I.database,
      path: "/dwh/data",
      title: say("Ачаалалт", "Loads"),
      text: say(
        "Mart бүр хэзээ, хэдэн мөрөөр, хэдэн ms-д ачаалагдсан — хүсвэл одоо дахин.",
        "When each mart was loaded, with how many rows, in how many ms — or now, again.",
      ),
      points: [
        say("Асахад нэг удаа, дараа нь цаг тутам", "Once at start, then hourly"),
        say("Ачаалалт бүр 10 минутын хязгаартай", "Each load has ten minutes"),
        say("«Одоо ачаалах» audit-д бичигдэнэ", "“Load now” is written to the audit"),
      ],
      who: "superadmin, operator",
    },
  ];

  const marts: { tone: Tone; name: string; grain: string; text: string; src: string[] }[] = [
    {
      tone: "violet",
      name: "dim_organisation",
      grain: say("байгууллага бүр", "one per organisation"),
      text: say(
        "Нэр, төрөл, sandbox, түр зогссон эсэх, үүссэн өдөр, идэвхтэй гишүүд.",
        "Name, kind, sandbox, suspended, created on, active members.",
      ),
      src: ["registry.tenants", "workspace.memberships"],
    },
    {
      tone: "blue",
      name: "fact_usage_daily",
      grain: say("өдөр × байгууллага × metric", "day × organisation × metric"),
      text: "active_users, actions, ai_calls, reports_sent, storage_mb.",
      src: ["registry.usage_events"],
    },
    {
      tone: "amber",
      name: "fact_activity_daily",
      grain: say("өдөр × байгууллага × action", "day × organisation × action"),
      text: say(
        "Audit-ийн үйлдлүүдийн тоо — user.login, member.invite гэх мэт.",
        "Audit actions counted — user.login, member.invite and so on.",
      ),
      src: ["workspace.audit_events"],
    },
    {
      tone: "teal",
      name: "fact_growth_daily",
      grain: say("өдөр бүр, платформ", "per day, platform-wide"),
      text: say("Шинэ хүн, шинэ гишүүнчлэл, шинэ байгууллага.", "New people, new memberships, new organisations."),
      src: ["registry.users · tenants", "workspace.memberships"],
    },
  ];

  const layers: [string, string][] = [
    ["BEGIN READ ONLY", say("Транзакц юу ч бичиж чадахгүй.", "The transaction can write nothing.")],
    [
      "ROLE gerege_nexus_dwh_reader",
      say("Зөвхөн dwh schema — registry, workspace, operator байхгүй.", "The dwh schema only — no registry, workspace or operator."),
    ],
    ["statement_timeout = 5s", say("Удаан query 5 секундэд зогсоно.", "A slow query stops at five seconds.")],
    [
      "SELECT * FROM (<sql>) q",
      say("Subquery дотор — хоёр дахь statement syntax алдаа болно.", "Inside a subquery — a second statement is a syntax error."),
    ],
    ["LIMIT 200", say("Хариу 200 мөрөөс хэтрэхгүй; асуулт 2000 тэмдэгт.", "No more than 200 rows back; 2000 characters in.")],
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
              <span className="lx-chip lx-chip--tiny t-violet cp-door__chip">{say("Дата агуулах", "Data warehouse")}</span>
            </a>
            <nav className="lx-nav__links" aria-label={say("Үндсэн цэс", "Main menu")}>
              <a href="#views">{say("Цонхнууд", "Windows")}</a>
              <a href="#ask">{say("Асуух", "Ask")}</a>
              <a href="#data">{say("Өгөгдөл", "Data")}</a>
              <a href="#safe">{say("Хамгаалалт", "Safeguards")}</a>
            </nav>
            <div className="lx-nav__actions">
              <span className="lx-lang">
                <LanguageSwitcher />
              </span>
              <a href="#signin" className="lx-pill lx-pill--accent lx-pill--icon">
                <span aria-hidden="true">
                  <Glyph d={I.lock} size={18} width={2.2} />
                </span>
                {say("Нэвтрэх", "Sign in")}
              </a>
            </div>
          </div>
        </header>

        <main>
          <section className="cp-hero" aria-labelledby="dwh-hero-title">
            <div className="lx-col cp-hero__copy">
              <span className="lx-proof cp-hero__proof">
                <span className="lx-proof__mark t-violet" aria-hidden="true">
                  <Glyph d={I.database} size={16} width={2.4} />
                </span>
                {host ? <>{host} · </> : null}
                <span className="dwl-live">{say("Цаг тутам шинэчлэгдэнэ", "Refreshed hourly")}</span>
              </span>
              <h1 id="dwh-hero-title">
                {say("Платформын өгөгдөл —", "The platform's data,")}
                <br />
                <em>{say("асуухад бэлэн.", "ready to be asked.")}</em>
              </h1>
              <p className="lx-hero__lede">
                {say(
                  "Бүх байгууллагын идэвх, хэрэглээ, өсөлт нэг агуулахад. Самбараас харж, асуултаа үгээр бичээд — AI-ийн бичсэн SQL ба хариуг шууд хүснэгтээр ав.",
                  "Every organisation's activity, usage and growth in one warehouse. Read it on the dashboard, or ask in words — and get the AI's SQL and the answer as a table.",
                )}
              </p>
              <div className="cp-hero__cta">
                <a href="#signin" className="lx-pill lx-pill--accent lx-pill--large">
                  {say("Консолын дансаар нэвтрэх", "Sign in with the console account")} <ArrowRight aria-hidden="true" />
                </a>
                <a href="#ask" className="lx-pill lx-pill--light lx-pill--large">
                  {say("Жишээ асуулт үзэх", "See an example")}
                </a>
              </div>
              <ul className="lx-hero__ticks cp-hero__ticks">
                <li>
                  <Tick tone="violet" />
                  {say("Зөвхөн уншдаг AI", "A read-only AI")}
                </li>
                <li>
                  <Tick tone="blue" />
                  {say("Консолын нэвтрэлт, TOTP", "The console's sign-in, TOTP")}
                </li>
                <li>
                  <Tick tone="teal" />
                  {say("4 mart, цаг тутам", "4 marts, hourly")}
                </li>
              </ul>
            </div>
            <AppWindow say={say} host={host} />
          </section>

          <section className="lx-s" id="views" aria-labelledby="dwh-views-title">
            <div className="lx-center">
              <Tag tone="blue">{say("ГУРВАН ЦОНХ", "THREE WINDOWS")}</Tag>
              <h2 className="lx-h2" id="dwh-views-title">
                {say("Нэг агуулах — ", "One warehouse, ")}
                <em>{say("гурван цонх", "three windows")}</em>
              </h2>
              <p className="lx-p">
                {say(
                  "Консол «одоо юу болж байна» гэж хэлдэг. Энд «хэн, хэдий хэмжээгээр, хэзээнээс» гэдгийг асууна.",
                  "The console says what is happening now. Here you ask who, how much, and since when.",
                )}
              </p>
            </div>
            <div className="lx-grid lx-grid--even" style={{ "--min": "300px" } as React.CSSProperties}>
              {views.map((view) => (
                <div key={view.path} className={`dwl-card t-${view.tone}`}>
                  <span className="lx-spread">
                    <span className="lx-icon">
                      <Glyph d={view.icon} size={21} />
                    </span>
                    <span className="lx-chip lx-chip--flat lx-mono">{view.path}</span>
                  </span>
                  <b className="lx-b18">{view.title}</b>
                  <p>{view.text}</p>
                  <ul>
                    {view.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  <span className="dwl-who">
                    <span>{say("Хэн", "Who")}</span>
                    <b>{view.who}</b>
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="lx-s" id="ask" aria-labelledby="dwh-ask-title">
            <div className="lx-center">
              <Tag tone="violet">{say("АСУУХ", "ASK")}</Tag>
              <h2 className="lx-h2" id="dwh-ask-title">
                {say("Асуултаас ", "From a question ")}
                <em>{say("хүснэгт хүртэл", "to a table")}</em>
              </h2>
              <p className="lx-p">
                {say(
                  "Жишээ асуулт сонгоод AI юу бичиж, юуг тоолж, ямар хамгаалалтаар ажиллуулдгийг хар.",
                  "Pick an example and see what the AI writes, what it counts, and what it runs inside.",
                )}
              </p>
            </div>
            <AskDemo say={say} />
          </section>

          <section className="lx-s" id="data" aria-labelledby="dwh-data-title">
            <div className="lx-center">
              <Tag tone="teal">{say("ӨГӨГДӨЛ", "DATA")}</Tag>
              <h2 className="lx-h2" id="dwh-data-title">
                {say("Дөрвөн mart — ", "Four marts — ")}
                <em>{say("хуулбар биш, хураангуй", "summaries, not copies")}</em>
              </h2>
              <p className="lx-p">
                {say(
                  "Нэг байгууллага нэг мөр, нэг metric-ийн нэг өдөр нэг мөр. Өдөр нь платформын цагийн бүсээр.",
                  "One row an organisation, one row a metric a day. Days are in the platform's time zone.",
                )}
              </p>
            </div>
            <div className="dwl-marts">
              {marts.map((mart) => (
                <div key={mart.name} className={`dwl-mart t-${mart.tone}`}>
                  <code>{mart.name}</code>
                  <span className="dwl-grain">{mart.grain}</span>
                  <p>{mart.text}</p>
                  <span className="dwl-src">
                    {mart.src.map((line) => (
                      <span key={line}>
                        {line}
                        <br />
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
            <div className="dwl-facts">
              <div>
                <i aria-hidden="true">⏱</i>
                <span>
                  <b>{say("Цаг тутам", "Hourly")}</b>
                  {say(
                    "Backend асахад нэг удаа, дараа нь цаг бүр. Ачаалалт бүр 10 минутын хязгаартай.",
                    "Once when the backend starts, then every hour. Each load has ten minutes.",
                  )}
                </span>
              </div>
              <div>
                <i aria-hidden="true">↻</i>
                <span>
                  <b>{say("Бүтнээр дахин бичнэ", "Rewritten whole")}</b>
                  {say(
                    "DELETE + INSERT … SELECT, mart бүр өөрийн транзакцид — уншигч хагас дутуу зүйл харахгүй.",
                    "DELETE + INSERT … SELECT, each mart in its own transaction — a reader never sees half a load.",
                  )}
                </span>
              </div>
              <div>
                <i aria-hidden="true">Σ</i>
                <span>
                  <b>{say("Зөв нийлбэр", "The right sums")}</b>
                  {say(
                    "storage_mb, active_users нь уншилт — max; бусад нь тоо — sum. Самбар ч, AI ч ингэж нийлүүлнэ.",
                    "storage_mb and active_users are readings — max; the rest are counts — sum. The dashboard and the AI both add them so.",
                  )}
                </span>
              </div>
            </div>
          </section>

          <section className="lx-s" id="safe" aria-labelledby="dwh-safe-title">
            <div className="lx-center">
              <Tag tone="red">{say("ХАМГААЛАЛТ", "SAFEGUARDS")}</Tag>
              <h2 className="lx-h2" id="dwh-safe-title">
                {say("AI-ийн SQL-д ", "The AI's SQL is ")}
                <em>{say("итгэхгүй", "not trusted")}</em>
                {say(" — тиймээс хашина", " — so it is fenced in")}
              </h2>
              <p className="lx-p">
                {say(
                  "Давхарга бүр дангаараа хамгаална. Хүмүүсийн бүртгэл, нууц үг, операторын өгөгдөл AI-д байхгүй.",
                  "Each layer holds on its own. People's records, secrets and the operators' data do not exist for the AI.",
                )}
              </p>
            </div>
            <div className="dwl-safe">
              <div className="dwl-layers">
                {layers.map(([code, text], index) => (
                  <div key={code} className="dwl-layer">
                    <em>{index + 1}</em>
                    <code>{code}</code>
                    <span>{text}</span>
                  </div>
                ))}
              </div>
              <div className="dwl-roles">
                <h4>{say("Хэн юу хийж чадах вэ", "Who may do what")}</h4>
                <table>
                  <thead>
                    <tr>
                      <th>{say("Үйлдэл", "Action")}</th>
                      <th>superadmin</th>
                      <th>operator</th>
                      <th>support</th>
                      <th>auditor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        [say("Самбар харах", "See the dashboard"), "tenant.read", true],
                        [say("AI-аас асуух", "Ask the AI"), "tenant.read", true],
                        [say("Одоо ачаалах", "Load now"), "settings.write", false],
                      ] as const
                    ).map(([action, capability, everyone]) => (
                      <tr key={action}>
                        <td>
                          {action}
                          <br />
                          <code>{capability}</code>
                        </td>
                        <td className="y">✓</td>
                        <td className="y">✓</td>
                        <td className={everyone ? "y" : "n"}>{everyone ? "✓" : "—"}</td>
                        <td className={everyone ? "y" : "n"}>{everyone ? "✓" : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p>
                  {say(
                    "Асуулт юу ч өөрчлөхгүй тул audit-гүй. Ачаалалт эхлээд audit-д ",
                    "A question changes nothing, so it has no audit row. A load is written to the audit first, as ",
                  )}
                  <span className="lx-mono">dwh.load</span>
                  {say(" гэж бичигдэнэ.", ".")}
                </p>
              </div>
            </div>
          </section>

          <DwhDoor eid={eid} form={form} say={say} />
        </main>

        <footer className="lx-footer">
          <div className="lx-footer__bottom cp-door__foot">
            <span>
              © 2026 Gerege Systems LLC · {brand.name} {say("Дата агуулах", "Data warehouse")}
            </span>
            <span className="lx-wrap lx-mono">{host ? <span>{host}</span> : null}</span>
          </div>
        </footer>
      </div>
    </BrandAccent>
  );
}

type Window = "bi" | "ask" | "data";
const PATHS: Record<Window, string> = { bi: "/dwh", ask: "/dwh/ask", data: "/dwh/data" };
const LINE =
  "0 92 18 86 36 88 54 74 72 78 90 62 108 70 126 66 144 54 162 60 180 46 198 52 216 40 234 48 252 36 270 44 288 30 306 38 324 34 342 26 360 40 378 28 396 22 414 30 432 20 450 26 468 16 486 24 504 14 522 18 540 10";
const POINTS = LINE.split(" ")
  .reduce<string[]>((all, value, index, list) => (index % 2 ? all : [...all, `${value},${list[index + 1]}`]), [])
  .join(" ");

/** The app, drawn: its three screens behind three tabs. Example data, and it says so. */
function AppWindow({ say, host }: { say: Say; host: string }) {
  const [tab, setTab] = useState<Window>("bi");
  const tabs: [Window, string][] = [
    ["bi", "BI"],
    ["ask", say("AI асуулт", "Ask AI")],
    ["data", say("Ачаалалт", "Loads")],
  ];
  return (
    <div className="dwl-win">
      <div className="dwl-bar">
        <span className="dwl-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="dwl-url">{(host || "reports") + PATHS[tab]}</span>
        <span className="dwl-tabs" role="tablist" aria-label={say("Дэлгэц", "Screen")}>
          {tabs.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </span>
      </div>
      <div className="dwl-body" role="tabpanel">
        {tab === "bi" && (
          <>
            <div className="dwl-kp">
              {(
                [
                  ["128", say("Байгууллага", "Organisations")],
                  ["94", say("30 хоногт идэвхтэй", "Active in 30 days")],
                  ["6 412", say("Хүмүүс", "People")],
                  ["81.3K", say("30 хоногийн үйлдэл", "Actions in 30 days")],
                ] as const
              ).map(([value, label]) => (
                <div key={label}>
                  <b>{value}</b>
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <div className="dwl-panel">
              <h5>
                {say("Өдрийн үйлдэл", "Actions a day")} <small>{say("30 хоног", "30 days")}</small>
              </h5>
              <svg viewBox="0 0 540 120" preserveAspectRatio="none" aria-hidden="true">
                <polygon points={`${POINTS} 540,120 0,120`} fill="currentColor" opacity="0.12" />
                <polyline points={POINTS} fill="none" stroke="currentColor" strokeWidth="2.5" />
              </svg>
            </div>
            <div className="dwl-panel" style={{ paddingBottom: 10 }}>
              <h5>
                {say("Хамгийн идэвхтэй", "Busiest")} <small>{say("энэ сар", "this month")}</small>
              </h5>
              {(
                [
                  ["А", "100%", "12.4K"],
                  ["Б", "74%", "9.2K"],
                  ["В", "51%", "6.3K"],
                ] as const
              ).map(([letter, width, value]) => (
                <div key={letter} className="dwl-top">
                  <span>
                    {say("Байгууллага", "Organisation")} {letter}
                  </span>
                  <i style={{ width }} />
                  <em>{value}</em>
                </div>
              ))}
            </div>
          </>
        )}
        {tab === "ask" && (
          <div className="t-violet">
            <div className="dwl-askb">
              <small>{say("Асуулт", "Question")}</small>
              {say("Энэ сарын хамгийн идэвхтэй 3 байгууллага?", "This month's three busiest organisations?")}
            </div>
            <pre className="dwl-sql">
              <K>SELECT</K> o.name, <F>SUM</F>(a.events) <K>AS</K> events{"\n"}
              <K>FROM</K> fact_activity_daily a <K>JOIN</K> dim_organisation o <K>USING</K> (organisation_id){"\n"}
              <K>WHERE</K> a.day &gt;= <F>date_trunc</F>(<S>&apos;month&apos;</S>, current_date){"\n"}
              <K>GROUP BY</K> o.name <K>ORDER BY</K> 2 <K>DESC LIMIT</K> 3
            </pre>
            <table className="dwl-rt">
              <thead>
                <tr>
                  <th>name</th>
                  <th>events</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["А", "12 418"],
                    ["Б", "9 207"],
                    ["В", "6 330"],
                  ] as const
                ).map(([letter, value]) => (
                  <tr key={letter}>
                    <td>
                      {say("Байгууллага", "Organisation")} {letter}
                    </td>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === "data" && (
          <div className="dwl-loads">
            <header>
              <b>{say("Mart-ын ачаалалт", "Mart loads")}</b>
              <span>{say("Одоо ачаалах", "Load now")}</span>
            </header>
            {(
              [
                ["dim_organisation", "128", "42"],
                ["fact_usage_daily", "18 960", "310"],
                ["fact_activity_daily", "52 104", "880"],
                ["fact_growth_daily", "365", "18"],
              ] as const
            ).map(([mart, rows, ms]) => (
              <div key={mart} className="dwl-load">
                <i aria-hidden="true">✓</i>
                <code className="lx-mono">{mart}</code>
                <span>
                  {rows} {say("мөр", "rows")}
                </span>
                <span>{ms} ms</span>
                <span>14:00</span>
              </div>
            ))}
            <p className="dwl-note">
              {say(
                "Mart бүр өөрийн транзакцид бүтнээр дахин бичигдэнэ — нэг нь унавал бусад нь шинэ хэвээр.",
                "Each mart is rewritten whole in its own transaction — if one fails, the others stay fresh.",
              )}
            </p>
          </div>
        )}
        <span className="dwl-ex">{say("жишээ өгөгдөл", "example data")}</span>
      </div>
    </div>
  );
}

const K = ({ children }: { children: ReactNode }) => <span className="k">{children}</span>;
const F = ({ children }: { children: ReactNode }) => <span className="f">{children}</span>;
const S = ({ children }: { children: ReactNode }) => <span className="s">{children}</span>;

/** Three questions, each walked from the words to the SQL to the rows. Example rows. */
function AskDemo({ say }: { say: Say }) {
  const [picked, setPicked] = useState(0);
  const month = (
    <>
      <F>date_trunc</F>(<S>&apos;month&apos;</S>, current_date)
    </>
  );
  const questions: { q: string; sql: ReactNode; expl: string; cols: [string, string]; rows: [string, string][] }[] = [
    {
      q: say("Энэ сарын хамгийн идэвхтэй 5 байгууллага аль вэ?", "Which five organisations are busiest this month?"),
      sql: (
        <>
          <K>SELECT</K> o.name <K>AS</K> organisation, <F>SUM</F>(a.events) <K>AS</K> events{"\n"}
          <K>FROM</K> fact_activity_daily a{"\n"}
          <K>JOIN</K> dim_organisation o <K>USING</K> (organisation_id){"\n"}
          <K>WHERE</K> a.day &gt;= {month}
          {"\n"}
          <K>GROUP BY</K> o.name <K>ORDER BY</K> events <K>DESC</K>
          {"\n"}
          <K>LIMIT</K> 5
        </>
      ),
      expl: say(
        "Энэ сарын эхнээс хойш байгууллага бүрийн audit үйлдлийн тоог нэмж, ихээс бага руу эрэмбэлэв.",
        "Adds up each organisation's audit actions since the start of the month, largest first.",
      ),
      cols: ["organisation", "events"],
      rows: [
        ["А", "12 418"],
        ["Б", "9 207"],
        ["В", "6 330"],
        ["Г", "4 912"],
        ["Д", "3 054"],
      ],
    },
    {
      q: say("Сүүлийн 7 хоногт хэдэн хүн шинээр нэмэгдсэн бэ?", "How many people joined in the last seven days?"),
      sql: (
        <>
          <K>SELECT</K> day, new_people{"\n"}
          <K>FROM</K> fact_growth_daily{"\n"}
          <K>WHERE</K> day &gt; current_date - 7{"\n"}
          <K>ORDER BY</K> day
        </>
      ),
      expl: say(
        "Платформын өдөр тутмын өсөлтөөс сүүлийн 7 хоногийн шинэ хүмүүсийг өдрөөр гаргав.",
        "The new people of the last seven days, a row a day, from the platform's daily growth.",
      ),
      cols: ["day", "new_people"],
      rows: [
        ["10-23", "41"],
        ["10-24", "37"],
        ["10-25", "12"],
        ["10-26", "9"],
        ["10-27", "48"],
      ],
    },
    {
      q: say("Энэ сард AI-г хамгийн их ашигласан байгууллагууд?", "Which organisations used the AI most this month?"),
      sql: (
        <>
          <K>SELECT</K> o.name, <F>SUM</F>(u.value) <K>AS</K> ai_calls{"\n"}
          <K>FROM</K> fact_usage_daily u{"\n"}
          <K>JOIN</K> dim_organisation o <K>USING</K> (organisation_id){"\n"}
          <K>WHERE</K> u.metric = <S>&apos;ai_calls&apos;</S>
          {"\n"} <K>AND</K> u.day &gt;= {month}
          {"\n"}
          <K>GROUP BY</K> o.name <K>ORDER BY</K> ai_calls <K>DESC LIMIT</K> 5
        </>
      ),
      expl: say(
        "ai_calls нь өдрийн тоо тул энэ сарын хугацаагаар нийлбэрийг авав.",
        "ai_calls is a daily count, so it is summed over the month.",
      ),
      cols: ["name", "ai_calls"],
      rows: [
        ["Б", "2 140"],
        ["А", "1 862"],
        ["Д", "977"],
        ["В", "604"],
        ["Е", "311"],
      ],
    },
  ];
  const current = questions[picked];
  const steps: [Tone, string][] = [
    ["violet", say("Асуулт", "Question")],
    ["blue", "SQL"],
    ["teal", say("Хамгаалалт", "Guard rails")],
    ["amber", say("Хүснэгт", "Table")],
  ];
  return (
    <div className="dwl-demo">
      <div className="dwl-qs t-violet">
        {questions.map((question, index) => (
          <button key={question.q} type="button" className="dwl-q" aria-pressed={picked === index} onClick={() => setPicked(index)}>
            <i>{index + 1}</i>
            {question.q}
          </button>
        ))}
        <p className="dwl-note">
          {say(
            "Агуулахаас хариулах боломжгүй асуултад AI SQL бичихгүй — шалтгааныг нь хэлнэ.",
            "A question the warehouse cannot answer gets no SQL — the AI says why.",
          )}
        </p>
      </div>
      <div className="dwl-pipe">
        <div className="dwl-steps">
          {steps.map(([tone, label], index) => (
            <span key={label} className={`t-${tone}`}>
              <em>{index + 1}</em>
              {label}
            </span>
          ))}
        </div>
        <div className="dwl-pb">
          <div>
            <h6>{say("AI-ийн бичсэн SQL", "The AI's SQL")}</h6>
            <pre className="dwl-sql">{current.sql}</pre>
            <div className="dwl-expl">{current.expl}</div>
            <div className="dwl-guard">
              <span>READ ONLY</span>
              <span>dwh_reader</span>
              <span>5s</span>
              <span>≤ 200 {say("мөр", "rows")}</span>
            </div>
          </div>
          <div>
            <h6>
              {say("Хариу", "Answer")} <small>· {say("жишээ", "example")}</small>
            </h6>
            <table className="dwl-rt">
              <thead>
                <tr>
                  <th>{current.cols[0]}</th>
                  <th>{current.cols[1]}</th>
                </tr>
              </thead>
              <tbody>
                {current.rows.map(([first, second]) => (
                  <tr key={first}>
                    <td>{/^[А-ЯЁӨҮ]$/.test(first) ? `${say("Байгууллага", "Organisation")} ${first}` : first}</td>
                    <td>{second}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The way in, as the design draws it: the console's operator sign-in (the
 * form ConsoleSignIn hands this door) in a card with a password and an eID
 * tab, and the host it really happens on. The eID tab is there only where the
 * console offers eID here; without it the card is the form alone.
 */
function DwhDoor({ eid, form, say }: { eid: ReactNode; form: ReactNode; say: Say }) {
  const [tab, setTab] = useState<"password" | "eid">("password");
  let consoleHost = "";
  try {
    consoleHost = new URL(consoleAPI(), typeof window === "undefined" ? "http://localhost" : window.location.href).host;
  } catch {
    consoleHost = "";
  }
  const ticks = [
    say("Нэвтрэлт консолын хост дээр — cookie тэндээ үлдэнэ", "Signing in happens on the console's host — the cookie stays there"),
    say("Үүрэг тань юуг харж болохыг шийднэ", "Your role decides what you may see"),
    say("Данс байхгүй бол консолын superadmin-д хандана уу", "No account? Ask a superadmin of the console"),
  ];
  return (
    <section className="dwl-door" id="signin" aria-labelledby="dwh-signin-title">
      <div>
        <h2 className="lx-h2" id="dwh-signin-title">
          {say("Агуулахаас", "Ready to ask")}
          <br />
          <em>{say("асуух уу?", "the warehouse?")}</em>
        </h2>
        <p>
          {say(
            "Консолын операторын данс, ижил TOTP. Тусдаа нууц үг, тусдаа session байхгүй — консол дээр нэвтэрмэгц энд ч нэвтэрсэн.",
            "The console's operator account, the same TOTP. No password or session of its own — signed in on the console is signed in here.",
          )}
        </p>
        <ul>
          {ticks.map((tick) => (
            <li key={tick}>
              <i aria-hidden="true">✓</i>
              {tick}
            </li>
          ))}
        </ul>
      </div>
      <div className="dwl-form">
        {eid ? (
          <div className="dwl-seg" role="tablist" aria-label={say("Нэвтрэх арга", "Way to sign in")}>
            <button type="button" role="tab" aria-selected={tab === "password"} onClick={() => setTab("password")}>
              {say("Нууц үг + TOTP", "Password + TOTP")}
            </button>
            <button type="button" role="tab" aria-selected={tab === "eid"} onClick={() => setTab("eid")}>
              eID
            </button>
          </div>
        ) : null}
        <div className="dwl-form__body">{eid && tab === "eid" ? eid : form}</div>
        {consoleHost ? (
          <p className="dwl-fnote">
            {say("Нэвтрэлт консолын хост дээр явагдана", "Signing in happens on the console's host")} · {consoleHost}
          </p>
        ) : null}
      </div>
    </section>
  );
}
