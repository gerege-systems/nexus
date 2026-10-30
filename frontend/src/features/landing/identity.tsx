"use client";

import { Glyph, I, Mark, Tag, useSay, type Tone } from "@/shared/landing-kit";

/**
 * Identity and permissions: the ways in, what a session is, and the platform
 * as an identity provider for other systems. Every number is the code's
 * (internal/platform/security, internal/oauth).
 */
export default function Identity() {
  const say = useSay();
  const ways: [Tone, string, string][] = [
    ["eid", I.fingerprint, "eID"],
    ["amber", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 12h8M12 12V3", "Google"],
    ["violet", I.link, "OIDC"],
    ["grey", I.lock, say("Нууц үг", "Password")],
  ];
  const facts: [Tone, string, string, string][] = [
    [
      "blue",
      I.key,
      say("256 бит", "256 bits"),
      say("Session token — санд зөвхөн SHA-256 digest хадгална", "Session token — the database keeps only its SHA-256 digest"),
    ],
    [
      "teal",
      "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
      say("12 ц · 90 мин", "12 h · 90 min"),
      say("Бүтэн хугацаа · идэвхгүй бол хаагдана", "Full lifetime · closed when idle"),
    ],
    ["amber", I.lock, say("5 / 15 мин", "5 / 15 min"), say("5 буруу оролдлого — дараа нь түгжээ", "Five wrong attempts, then a lock")],
    [
      "violet",
      "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 8l5 5M22 8l-5 5",
      say("Шууд", "At once"),
      say("Хасагдсан гишүүний session тэр дороо зогсоно", "A removed member's session stops there and then"),
    ],
  ];
  const grants: [Tone, string, string, string, string][] = [
    ["blue", I.person, "authorization_code", say("PKCE заавал", "PKCE required"), say("Хэрэглэгчийн нэвтрэлт", "A person signing in")],
    [
      "teal",
      I.refresh,
      "refresh_token",
      say("Эргэлт + давталт илрүүлэх", "Rotation and reuse detection"),
      say("Хулгайлсан token ажиллахгүй", "A stolen token stops working"),
    ],
    [
      "amber",
      I.servers,
      "client_credentials",
      say("Машин хоорондын дуудлага", "Machine to machine"),
      say("Хүнгүй систем", "Systems with nobody at them"),
    ],
    ["violet", I.shieldTick, "id_token", "RS256 JWT", "/.well-known/jwks.json"],
  ];
  const relying: [Tone, string, string][] = [
    ["teal", I.chart, "Grafana"],
    ["blue", I.servers, say("Nexus-ийн бусад суулгац", "Other Nexus installations")],
    ["violet", I.code, say("Таны бүртгүүлсэн клиент", "A client you register")],
  ];
  return (
    <section className="lx-s lx-s--split" id="identity" aria-labelledby="lx-identity-title">
      <div className="lx-col" style={{ flex: "1 1 440px" }}>
        <Tag>{say("ТАНИЛТ БА ЭРХ", "IDENTITY AND PERMISSIONS")}</Tag>
        <h2 className="lx-h2" id="lx-identity-title">
          {say("Хэн бэ гэдгийг улс,", "The state says who you are,")}
          <br />
          <em>{say("юу хийхийг байгууллага шийднэ", "your organisation says what you may do")}</em>
        </h2>
        <p className="lx-p">
          {say(
            "e-ID Mongolia, Google, гадаад OIDC эсвэл нууц үг — аль замаар орсон ч нэг session, нэг эрхийн загвар. Платформ хаалттай: зөвхөн урьдчилан бүртгэгдсэн эсвэл урилгатай хүн нэвтэрнэ.",
            "e-ID Mongolia, Google, an outside OIDC provider or a password — whichever way you come in, it is one session and one permission model. The platform is closed: only people registered in advance or invited can sign in.",
          )}
        </p>
        <div className="lx-ways">
          {ways.map(([tone, icon, label], index) => (
            <span key={label} className={`t-${tone}${index === 0 ? " lx-ways--on" : ""}`}>
              <Glyph d={icon} size={22} width={index === 0 ? 2.2 : 2} />
              {label}
            </span>
          ))}
        </div>
        <div className="lx-grid2 lx-grow">
          {facts.map(([tone, icon, big, small]) => (
            <div key={big} className={`lx-fact t-${tone}`}>
              <span className="lx-icon lx-icon--sm lx-icon--card">
                <Glyph d={icon} size={20} />
              </span>
              <b>{big}</b>
              <span className="lx-body13">{small}</span>
            </div>
          ))}
        </div>
        <div className="lx-tint lx-tint--row t-blue">
          <span className="lx-icon lx-icon--lg">
            <Glyph size={26}>
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <path d="M14 14h3v3M21 21v.01M17 21h-3v-3" />
            </Glyph>
          </span>
          <span className="lx-stack">
            <span className="lx-wrap">
              <b className="lx-b16">{say("Элсэх QR", "Join QR")}</b>
              <span className="lx-chip lx-chip--white lx-mono">/join/&lt;slug&gt;</span>
            </span>
            <span className="lx-body13">
              {say(
                "Байгууллага бүр нэг тогтмол QR-тэй — ажилтан уншуулж, маягтаа бөглөөд хүсэлт илгээнэ.",
                "Every organisation has one fixed QR code: staff scan it, fill in the form and send a request.",
              )}
            </span>
          </span>
        </div>
      </div>

      <div className="lx-panel2 t-blue" style={{ flex: "1 1 480px" }}>
        <Tag card>{say("ПЛАТФОРМ ӨӨРӨӨ IdP", "THE PLATFORM IS AN IdP")}</Tag>
        <h3 className="lx-h3 lx-h3--lg">
          {say("Нэг нэвтрэлтээр", "One sign-in")}
          <br />
          <em>{say("бусад систем ч орно", "opens other systems too")}</em>
        </h3>
        <p className="lx-body15">
          {say(
            "Nexus бол OAuth2 Authorization Server ба OpenID Connect Provider. Зарласан бүхэн нь ажилладаг — Grafana, Nexus-ийн бусад суулгацууд ч энэ рэйлээр нэвтэрдэг.",
            "Nexus is an OAuth2 authorization server and an OpenID Connect provider. Everything it advertises works — Grafana and other Nexus installations sign in over this rail too.",
          )}
        </p>
        <div className="lx-sso">
          <span className="lx-sso__from">
            <Mark size={44} inverse />
            <b>{say("Нэг session", "One session")}</b>
            <span className="lx-mono">OIDC provider</span>
          </span>
          <span className="lx-sso__wire" aria-hidden="true" />
          <span className="lx-sso__to">
            {relying.map(([tone, icon, label]) => (
              <span key={label} className={`t-${tone}`}>
                <span className="lx-icon lx-icon--xs lx-icon--card">
                  <Glyph d={icon} size={16} width={2.2} />
                </span>
                {label}
              </span>
            ))}
          </span>
        </div>
        <div className="lx-grid2">
          {grants.map(([tone, icon, code, title, note]) => (
            <div key={code} className={`lx-grant t-${tone}`}>
              <span className="lx-icon lx-icon--sm lx-icon--soft">
                <Glyph d={icon} size={20} />
              </span>
              <span className="lx-stack">
                <span className="lx-mono lx-ink">{code}</span>
                <b className="lx-b15">{title}</b>
                <span className="lx-body12">{note}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="lx-ttl">
          <span className="lx-ttl__head">
            <b className="lx-b14">{say("Token-ий насжилт", "Token lifetimes")}</b>
            <span className="lx-body12">
              {say("Богино access — цуцлалт хурдан хүрнэ", "A short access token, so a revocation lands fast")}
            </span>
          </span>
          <span className="lx-ttl__bar t-blue">
            <span>Access</span>
            <i>
              <i style={{ width: "0.2%" }} />
            </i>
            <b>{say("1 цаг", "1 hour")}</b>
          </span>
          <span className="lx-ttl__bar t-teal">
            <span>Refresh</span>
            <i>
              <i style={{ width: "100%" }} />
            </i>
            <b>{say("30 хоног", "30 days")}</b>
          </span>
        </div>
      </div>
    </section>
  );
}
