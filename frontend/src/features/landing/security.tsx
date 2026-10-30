"use client";

import { Glyph, I, Tag, min, useSay, type Tone } from "@/shared/landing-kit";

/**
 * Security, layer by layer: six layers of six controls each, every one of them
 * in the code (internal/platform/security, internal/oauth, dbguard, the CI
 * workflows), and where to report what they miss (SECURITY.md).
 */
export default function Security() {
  const say = useSay();
  const numbers: [Tone, string, string][] = [
    ["teal", "6", say("хамгаалалтын давхарга", "layers of protection")],
    ["blue", "36", say("кодод хэрэгжсэн хяналт", "controls built into the code")],
    ["violet", "3", say("автомат скан push бүрт", "automatic scans on every push")],
    ["amber", "0", say("нууц түлхүүр хөтөчид", "secret keys in the browser")],
  ];
  const layers: { tone: Tone; icon: string; title: string; sub: string; items: string[] }[] = [
    {
      tone: "eid",
      icon: I.fingerprint,
      title: say("Танилт ба session", "Identity and sessions"),
      sub: say("Хэн бэ гэдгийг найдвартай", "Knowing who it is, reliably"),
      items: [
        say("Session token 256 бит — санд зөвхөн SHA-256 digest", "256-bit session tokens — only a SHA-256 digest is stored"),
        say("Нууц үг bcrypt-ээр hash хийгдэнэ", "Passwords hashed with bcrypt"),
        say("12 цагийн хугацаа, 90 мин идэвхгүй бол хаагдана", "12-hour lifetime, closed after 90 idle minutes"),
        say("15 минутад 5 буруу оролдлого — түгжээ", "Five wrong attempts in 15 minutes — a lock"),
        say("Нэвтрэлтэд IP тус бүрийн хурдны хязгаар", "Per-IP rate limits on sign-in"),
        say("Хасагдсан гишүүний session тэр дороо зогсоно", "A removed member's session stops at once"),
      ],
    },
    {
      tone: "blue",
      icon: I.link,
      title: "OAuth2 / OIDC",
      sub: say("Платформ өөрөө IdP", "The platform is the IdP"),
      items: [
        say("authorization_code-д PKCE заавал", "PKCE required for authorization_code"),
        say("Refresh token эргэлт ба давтан ашиглалт илрүүлэх", "Refresh token rotation and reuse detection"),
        say("Клиентийн нууцыг constant-time харьцуулна", "Client secrets compared in constant time"),
        say("Access token 1 цаг, opaque — introspect-оор", "Opaque one-hour access tokens, checked by introspection"),
        say("id_token RS256, JWKS-ээр баталгаажна", "RS256 id_tokens, verified against the JWKS"),
        say("Зөвхөн бүртгэлтэй redirect URI", "Registered redirect URIs only"),
      ],
    },
    {
      tone: "teal",
      icon: I.database,
      title: say("Өгөгдөл", "Data"),
      sub: say("Байгууллага бүр өөрийн хананы цаана", "Every organisation behind its own wall"),
      items: [
        say("Query бүр tenant_id-аар шүүгдэнэ", "Every query filtered by tenant_id"),
        say("PostgreSQL RLS — dbguard хоёр дахь хана", "PostgreSQL RLS — dbguard, the second wall"),
        say("Гурван schema, хилийг тест барина", "Three schemas, their boundaries held by tests"),
        say("Credential-ийг SecretSealer битүүмжилнэ", "Credentials sealed by the SecretSealer"),
        say("Нөөц age-ээр шифрлэгдэнэ — fail-closed", "Backups encrypted with age — fail-closed"),
        say("Суулгаагүй, унтраасан аппын зам 403", "An app not installed or switched off answers 403"),
      ],
    },
    {
      tone: "violet",
      icon: "M3 4h18v14H3zM8 21h8M12 18v3M7 9l3 2-3 2M13 13h4",
      title: say("Вэб хамгаалалт", "Web protection"),
      sub: say("Хөтөч дээрх халдлагаас", "Against attacks in the browser"),
      items: [
        say("CSP — хүсэлт бүрт шинэ nonce, strict-dynamic", "CSP with a fresh nonce per request, strict-dynamic"),
        say("frame-ancestors none — clickjacking хаалттай", "frame-ancestors none — no clickjacking"),
        say("CSRF хамгаалалт middleware гинжинд", "CSRF protection in the middleware chain"),
        say("HSTS, X-Content-Type-Options production-д", "HSTS and X-Content-Type-Options in production"),
        say("Cookie: HttpOnly, SameSite, Secure", "Cookies: HttpOnly, SameSite, Secure"),
        say("Open redirect хориотой — зөвхөн HTTPS, credential-гүй", "No open redirects — HTTPS only, no credentials"),
      ],
    },
    {
      tone: "amber",
      icon: I.shieldTick,
      title: say("Оператор ба аудит", "Operators and audit"),
      sub: say("Удирдлагад ч хязгаар бий", "Limits for those in charge too"),
      items: [
        say("Тусдаа origin, тусдаа cookie", "A separate origin and a separate cookie"),
        say("Хоёр дахь хүчин зүйл (TOTP) заавал", "A second factor (TOTP), always"),
        say("4 үүрэг · 15 чадвар — нэг хүснэгтээс", "4 roles · 15 capabilities — from one table"),
        say("Impersonation шалтгаантай, хугацаатай, бүртгэлтэй", "Impersonation with a reason, a time limit and a record"),
        say("Консолын бичих үйлдэл бүр аудитад", "Every console write in the audit trail"),
        say("Устгал 30 хоногийн дараа, break-glass сэрэмжлүүлэгтэй", "Deletion after 30 days; break-glass raises an alert"),
      ],
    },
    {
      tone: "red",
      icon: I.code,
      title: say("Хангамжийн гинж ба CI", "Supply chain and CI"),
      sub: say("Код орохоос өмнө шалгагдана", "Checked before the code goes in"),
      items: [
        say("govulncheck — хамаарлын эмзэг байдал", "govulncheck — vulnerable dependencies"),
        say("gosec — эх кодын статик шинжилгээ", "gosec — static analysis of the source"),
        say("golangci-lint — зөв байдал", "golangci-lint — correctness"),
        say("Даваа бүр хуваарьт эмзэг байдлын скан", "A scheduled vulnerability scan every Monday"),
        say("Каталог Ed25519 гарын үсэгтэй", "An Ed25519-signed catalogue"),
        say("Production-д төрийн системийн mock унтарна", "Government-system mocks are off in production"),
      ],
    },
  ];
  return (
    <section className="lx-s" id="security" aria-labelledby="lx-security-title">
      <div className="lx-center">
        <Tag tone="teal">{say("АЮУЛГҮЙ БАЙДАЛ", "SECURITY")}</Tag>
        <h2 className="lx-h2" id="lx-security-title">
          {say("Хамгаалалт нэмэлт биш —", "Protection is not an extra —")}
          <br />
          <em>{say("давхарга бүрт суурилсан", "it is built into every layer")}</em>
        </h2>
        <p className="lx-p">
          {say(
            "Нэвтрэлтээс өгөгдлийн сан, хөтчөөс CI хүртэл — нэг давхарга алдвал дараагийнх нь барина.",
            "From sign-in to the database, from the browser to CI: when one layer misses, the next one holds.",
          )}
        </p>
      </div>
      <div className="lx-grid" style={min("200px")}>
        {numbers.map(([tone, value, label]) => (
          <div key={label} className={`lx-secnum t-${tone}`}>
            <b className="lx-ink">{value}</b>
            <span className="lx-body13">{label}</span>
          </div>
        ))}
      </div>
      <div className="lx-grid lx-grid--even" style={min("360px")}>
        {layers.map((layer) => (
          <div key={layer.title} className={`lx-box lx-box--flush t-${layer.tone}`}>
            <div className="lx-sec__head">
              <span className="lx-icon lx-icon--lift">
                <Glyph d={layer.icon} size={22} />
              </span>
              <span className="lx-stack lx-grow">
                <b className="lx-b18">{layer.title}</b>
                <span className="lx-ink lx-b12">{layer.sub}</span>
              </span>
              <span className="lx-chip lx-chip--white lx-chip--tiny lx-chip--flat">
                {say(`${layer.items.length} хяналт`, `${layer.items.length} controls`)}
              </span>
            </div>
            <ul className="lx-sec__items">
              {layer.items.map((item) => (
                <li key={item}>
                  <span className="lx-tick" aria-hidden="true">
                    <Glyph d={I.tick} size={12} width={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="lx-tint lx-tint--row lx-report t-teal">
        <span className="lx-icon lx-icon--lg">
          <Glyph d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM12 8v4M12 16h.01" size={24} />
        </span>
        <span className="lx-stack lx-report__text">
          <b className="lx-b16">{say("Эмзэг байдал олсон уу?", "Found a vulnerability?")}</b>
          <span className="lx-body14">
            {say(
              "Нийтийн issue-д биш, хувийн журмаар мэдээлнэ үү — SECURITY.md-д дэлгэрэнгүй.",
              "Report it privately, not in a public issue — SECURITY.md has the details.",
            )}
          </span>
        </span>
        <a className="lx-chip lx-chip--white lx-report__mail" href="mailto:security@gerege.mn">
          security@gerege.mn
        </a>
      </div>
    </section>
  );
}
