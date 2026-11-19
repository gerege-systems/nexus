"use client";

import Link from "next/link";
import { useT } from "../t";

// Part 1 of the Identity design artboard (landing/Identity.dc.html).
export default function Part1() {
  const t = useT();
  return (
    <section className="[position:relative] [padding:64px_20px_0]">
      <div
        className="lp-water [position:absolute] [left:50%] [top:24px] [transform:translateX(-50%)] [font-size:220px] [font-weight:800] [letter-spacing:-0.05em] [color:#e6ecf9] [white-space:nowrap] [line-height:1] [pointer-events:none] [user-select:none]"
        aria-hidden="true"
      >
        {"IDENTITY"}
      </div>
      <div className="[position:relative] [max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:18px]">
        <div className="lp-2 [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] [gap:40px] [align-items:center]">
          <div className="[display:flex] [flex-direction:column] [gap:18px]">
            <span className="[align-self:flex-start] [padding:6px_12px] [border-radius:9999px] [background:#f4f0fe] [color:#5b3fc4] [font-size:12px] [font-weight:800] [letter-spacing:0.08em]">
              {t("ТАНИЛТ БА ЭРХ")}
            </span>
            <h2 className="lp-h1 [margin:0] [font-size:46px] [font-weight:800] [letter-spacing:-0.045em] [line-height:1.08]">
              {t("Хэн бэ гэдгийг улс,")}
              <br />
              <span className="[color:#5b3fc4]">{t("юу хийхийг байгууллага шийднэ")}</span>
            </h2>
            <p className="[margin:0] [max-width:560px] [font-size:17px] [color:#4a5272] [line-height:1.6]">
              {t(
                "e-ID Mongolia, Google, гадаад OIDC эсвэл нууц үг — аль замаар орсон ч нэг session, нэг эрхийн загвар. Платформ хаалттай: зөвхөн урьдчилан бүртгэгдсэн эсвэл урилгатай хүн нэвтэрнэ.",
              )}
            </p>
            <div className="[display:flex] [gap:10px] [flex-wrap:wrap]">
              <Link
                className="[height:52px] [padding:0_24px] [border-radius:9999px] [background:linear-gradient(180deg,_var(--site-accent-2),_var(--site-accent))] [color:#ffffff] [font-size:15px] [font-weight:700] [display:flex] [align-items:center] [box-shadow:0_10px_24px_rgba(24,105,235,0.3)]"
                href="/login"
              >
                {t("Нэвтрэх")}
              </Link>
              <a
                className="[height:52px] [padding:0_22px] [border-radius:9999px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [font-size:15px] [font-weight:700] [display:flex] [align-items:center]"
                href="#idp"
              >
                {"OIDC provider"}
              </a>
            </div>
          </div>
          <div className="[position:relative] [background:linear-gradient(160deg,_#ffffff_0%,_#f4f0fe_100%)] [border:1px_solid_#e4dbfb] [border-radius:30px] [padding:24px] [display:flex] [flex-direction:column] [gap:6px] [box-shadow:0_30px_60px_-36px_rgba(91,63,196,0.45)]">
            <div className="[display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:10px]">
              <div className="[padding:14px_8px] [border-radius:18px] [background:#5b3fc4] [border:1px_solid_#5b3fc4] [color:#ffffff] [display:flex] [flex-direction:column] [align-items:center] [gap:6px] [text-align:center] [box-shadow:0_14px_26px_-14px_rgba(91,63,196,0.8)]">
                <span className="[width:36px] [height:36px] [border-radius:12px] [background:rgba(255,255,255,0.18)] [color:#ffffff] [display:flex] [align-items:center] [justify-content:center]">
                  <svg
                    aria-hidden="true"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" />
                  </svg>
                </span>
                <b className="[font-size:14px] [font-weight:800]">{"e-ID"}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.75]">{"QR · App2App"}</span>
              </div>
              <div className="[padding:14px_8px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [display:flex] [flex-direction:column] [align-items:center] [gap:6px] [text-align:center] [box-shadow:none]">
                <span className="[width:36px] [height:36px] [border-radius:12px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
                  <svg
                    aria-hidden="true"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 12a9 9 0 1 1-3-6.7M21 12h-9" />
                  </svg>
                </span>
                <b className="[font-size:14px] [font-weight:800]">{"Google"}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.75]">{"OAuth"}</span>
              </div>
              <div className="[padding:14px_8px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [display:flex] [flex-direction:column] [align-items:center] [gap:6px] [text-align:center] [box-shadow:none]">
                <span className="[width:36px] [height:36px] [border-radius:12px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
                  <svg
                    aria-hidden="true"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M8 8l-5 4 5 4M16 8l5 4-5 4" />
                  </svg>
                </span>
                <b className="[font-size:14px] [font-weight:800]">{"OIDC"}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.75]">{t("гадаад")}</span>
              </div>
              <div className="[padding:14px_8px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [color:#0f1a4a] [display:flex] [flex-direction:column] [align-items:center] [gap:6px] [text-align:center] [box-shadow:none]">
                <span className="[width:36px] [height:36px] [border-radius:12px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
                  <svg
                    aria-hidden="true"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
                  </svg>
                </span>
                <b className="[font-size:14px] [font-weight:800]">{t("Нууц үг")}</b>
                <span className="[font-family:var(--font-landing-mono)] [font-size:10.5px] [opacity:0.75]">{"bcrypt"}</span>
              </div>
            </div>
            <svg aria-hidden="true" width="100%" height="56" viewBox="0 0 400 56" preserveAspectRatio="none">
              <path
                d="M50 0 C50 34 200 22 200 56 M150 0 C150 30 200 26 200 56 M250 0 C250 30 200 26 200 56 M350 0 C350 34 200 22 200 56"
                fill="none"
                stroke="#b9a5f2"
                strokeWidth="1.6"
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="[align-self:center] [display:flex] [align-items:center] [gap:10px] [padding:14px_22px] [border-radius:9999px] [background:linear-gradient(180deg,_var(--site-accent-2),_var(--site-accent))] [color:#ffffff] [box-shadow:0_16px_30px_-14px_rgba(24,105,235,0.7)]">
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              <b className="[font-size:17px] [font-weight:800]">{t("Нэг session")}</b>
            </div>
            <div className="[margin-top:14px] [padding:14px_16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [justify-content:space-between] [align-items:center] [gap:10px] [flex-wrap:wrap]">
              <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [color:#2b3664]">{"session_token"}</span>
              <span className="[display:flex] [gap:6px]">
                <span className="[padding:5px_11px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
                  {t("256 бит")}
                </span>
                <span className="[padding:5px_11px] [border-radius:9999px] [background:#f4f0fe] [color:#5b3fc4] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
                  {"SHA-256"}
                </span>
                <span className="[padding:5px_11px] [border-radius:9999px] [background:#eaf8f4] [color:#0b7a6b] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
                  {t("нэг эрхийн загвар")}
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
