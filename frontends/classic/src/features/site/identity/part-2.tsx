"use client";

import { useT } from "../t";
// Part 2 of the Identity design artboard (landing/Identity.dc.html).
export default function Part2() {
  const t = useT();
  return (
    <section className="[padding:48px_20px_0]">
      <div className="[max-width:1200px] [margin:0_auto] [display:flex] [flex-direction:column] [gap:16px]">
        <div className="lp-2 [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:26px] [padding:22px_24px] [display:grid] [grid-template-columns:auto_minmax(0,_1fr)_auto] [gap:20px] [align-items:center]">
          <span className="[width:56px] [height:56px] [border-radius:18px] [background:color-mix(in_srgb,_var(--site-accent)_10%,_#ffffff)] [border:1px_solid_color-mix(in_srgb,_var(--site-accent)_22%,_#ffffff)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center] [font-size:14px] [font-weight:800]">
            {"e-ID"}
          </span>
          <div className="[display:flex] [flex-direction:column] [gap:6px]">
            <div className="[display:flex] [gap:10px] [align-items:baseline] [flex-wrap:wrap]">
              <b className="[font-size:19px] [font-weight:800]">{"e-ID Mongolia"}</b>
              <a className="[font-family:var(--font-landing-mono)] [font-size:12.5px] [font-weight:600]" href="https://eidmongolia.mn/">
                {"eidmongolia.mn"}
              </a>
            </div>
            <span className="[font-size:14px] [color:#4a5272] [line-height:1.55]">
              {t(
                "Иргэнийг таних үндэсний дэд бүтэц. Nexus нууц үг хадгалахын оронд түүнээс асууна — QR, регистр эсвэл App2App. Gerege-ийнх биш, улсынх.",
              )}
            </span>
          </div>
          <div className="[display:flex] [gap:6px] [flex-wrap:wrap]">
            <span className="[padding:5px_11px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"QR"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {t("Регистрээр push")}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"App2App"}
            </span>
            <span className="[padding:5px_11px] [border-radius:9999px] [background:var(--site-tint)] [color:var(--site-accent)] [font-size:12.5px] [font-weight:700] [white-space:nowrap]">
              {"PIN1 · PIN2"}
            </span>
          </div>
        </div>
        <div className="lp-4 [display:grid] [grid-template-columns:repeat(4,_minmax(0,_1fr))] [gap:14px]">
          <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:10px]">
            <span className="[width:40px] [height:40px] [border-radius:13px] [background:var(--site-tint)] [color:var(--site-accent)] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10.8 12.2L20 3M16 7l3 3" />
              </svg>
            </span>
            <b className="[font-size:26px] [font-weight:800] [letter-spacing:-0.03em] [color:var(--site-accent)]">{t("256 бит")}</b>
            <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.5]">
              {t("Session token — санд зөвхөн SHA-256 digest хадгална")}
            </span>
            <span
              className="[margin-top:auto] [height:5px] [border-radius:3px] [background:#eceff7] [overflow:hidden] [display:block]"
              aria-hidden="true"
            >
              <span className="[display:block] [width:100%] [height:100%] [background:var(--site-accent)] [border-radius:3px]" />
            </span>
          </div>
          <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:10px]">
            <span className="[width:40px] [height:40px] [border-radius:13px] [background:#f4f0fe] [color:#5b3fc4] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M12 8v4l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />
              </svg>
            </span>
            <b className="[font-size:26px] [font-weight:800] [letter-spacing:-0.03em] [color:#5b3fc4]">{t("12 ц · 90 мин")}</b>
            <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.5]">{t("Бүтэн хугацаа · идэвхгүй бол хаагдана")}</span>
            <span
              className="[margin-top:auto] [height:5px] [border-radius:3px] [background:#eceff7] [overflow:hidden] [display:block]"
              aria-hidden="true"
            >
              <span className="[display:block] [width:62%] [height:100%] [background:#5b3fc4] [border-radius:3px]" />
            </span>
          </div>
          <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:10px]">
            <span className="[width:40px] [height:40px] [border-radius:13px] [background:#fff4e0] [color:#9a5a00] [display:flex] [align-items:center] [justify-content:center]">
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
            <b className="[font-size:26px] [font-weight:800] [letter-spacing:-0.03em] [color:#9a5a00]">{t("5 / 15 мин")}</b>
            <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.5]">{t("5 буруу оролдлого — дараа нь түгжээ")}</span>
            <span
              className="[margin-top:auto] [height:5px] [border-radius:3px] [background:#eceff7] [overflow:hidden] [display:block]"
              aria-hidden="true"
            >
              <span className="[display:block] [width:33%] [height:100%] [background:#9a5a00] [border-radius:3px]" />
            </span>
          </div>
          <div className="lp-card [box-shadow:0_24px_48px_-36px_#0f1a4a59] [background:#ffffff] [border:1px_solid_#e6eaf5] [border-radius:22px] [padding:20px] [display:flex] [flex-direction:column] [gap:10px]">
            <span className="[width:40px] [height:40px] [border-radius:13px] [background:#fdf0ed] [color:#b23a26] [display:flex] [align-items:center] [justify-content:center]">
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
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
            </span>
            <b className="[font-size:26px] [font-weight:800] [letter-spacing:-0.03em] [color:#b23a26]">{t("Шууд")}</b>
            <span className="[font-size:13.5px] [color:#4a5272] [line-height:1.5]">
              {t("Хасагдсан гишүүний session тэр дороо зогсоно")}
            </span>
            <span
              className="[margin-top:auto] [height:5px] [border-radius:3px] [background:#eceff7] [overflow:hidden] [display:block]"
              aria-hidden="true"
            >
              <span className="[display:block] [width:8%] [height:100%] [background:#b23a26] [border-radius:3px]" />
            </span>
          </div>
        </div>
        <div className="lp-2 [background:linear-gradient(135deg,_#ffffff_0%,_#f4f0fe_100%)] [border:1px_solid_#e4dbfb] [border-radius:28px] [padding:24px] [display:grid] [grid-template-columns:auto_minmax(0,_0.9fr)_minmax(0,_1.4fr)] [gap:28px] [align-items:center]">
          <div className="[padding:10px] [border-radius:22px] [background:#ffffff] [border:1px_solid_#e4dbfb] [box-shadow:0_18px_36px_-24px_rgba(91,63,196,0.6)]">
            <svg
              className="[display:block] [background:#ffffff] [border-radius:14px]"
              role="img"
              aria-label={t("Элсэх QR")}
              viewBox="-2 -2 25 25"
              width="132"
              height="132"
            >
              <path
                d="M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM8 0h1v1h-1zM10 0h1v1h-1zM11 0h1v1h-1zM13 0h1v1h-1zM14 0h1v1h-1zM15 0h1v1h-1zM16 0h1v1h-1zM17 0h1v1h-1zM18 0h1v1h-1zM19 0h1v1h-1zM20 0h1v1h-1zM0 1h1v1h-1zM6 1h1v1h-1zM9 1h1v1h-1zM10 1h1v1h-1zM12 1h1v1h-1zM14 1h1v1h-1zM20 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM6 2h1v1h-1zM8 2h1v1h-1zM9 2h1v1h-1zM11 2h1v1h-1zM14 2h1v1h-1zM16 2h1v1h-1zM17 2h1v1h-1zM18 2h1v1h-1zM20 2h1v1h-1zM0 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM10 3h1v1h-1zM11 3h1v1h-1zM12 3h1v1h-1zM14 3h1v1h-1zM16 3h1v1h-1zM17 3h1v1h-1zM18 3h1v1h-1zM20 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM8 4h1v1h-1zM11 4h1v1h-1zM14 4h1v1h-1zM16 4h1v1h-1zM17 4h1v1h-1zM18 4h1v1h-1zM20 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM12 5h1v1h-1zM14 5h1v1h-1zM20 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM15 6h1v1h-1zM16 6h1v1h-1zM17 6h1v1h-1zM18 6h1v1h-1zM19 6h1v1h-1zM20 6h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM0 8h1v1h-1zM2 8h1v1h-1zM3 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM10 8h1v1h-1zM12 8h1v1h-1zM13 8h1v1h-1zM15 8h1v1h-1zM16 8h1v1h-1zM18 8h1v1h-1zM20 8h1v1h-1zM1 9h1v1h-1zM2 9h1v1h-1zM4 9h1v1h-1zM8 9h1v1h-1zM9 9h1v1h-1zM11 9h1v1h-1zM14 9h1v1h-1zM17 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM0 10h1v1h-1zM1 10h1v1h-1zM3 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM9 10h1v1h-1zM10 10h1v1h-1zM11 10h1v1h-1zM13 10h1v1h-1zM14 10h1v1h-1zM15 10h1v1h-1zM17 10h1v1h-1zM18 10h1v1h-1zM2 11h1v1h-1zM4 11h1v1h-1zM5 11h1v1h-1zM8 11h1v1h-1zM11 11h1v1h-1zM12 11h1v1h-1zM15 11h1v1h-1zM16 11h1v1h-1zM19 11h1v1h-1zM20 11h1v1h-1zM0 12h1v1h-1zM2 12h1v1h-1zM3 12h1v1h-1zM6 12h1v1h-1zM7 12h1v1h-1zM8 12h1v1h-1zM9 12h1v1h-1zM12 12h1v1h-1zM13 12h1v1h-1zM15 12h1v1h-1zM17 12h1v1h-1zM18 12h1v1h-1zM20 12h1v1h-1zM8 13h1v1h-1zM10 13h1v1h-1zM11 13h1v1h-1zM13 13h1v1h-1zM14 13h1v1h-1zM16 13h1v1h-1zM19 13h1v1h-1zM0 14h1v1h-1zM1 14h1v1h-1zM2 14h1v1h-1zM3 14h1v1h-1zM4 14h1v1h-1zM5 14h1v1h-1zM6 14h1v1h-1zM9 14h1v1h-1zM11 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM15 14h1v1h-1zM17 14h1v1h-1zM18 14h1v1h-1zM20 14h1v1h-1zM0 15h1v1h-1zM6 15h1v1h-1zM8 15h1v1h-1zM9 15h1v1h-1zM10 15h1v1h-1zM13 15h1v1h-1zM16 15h1v1h-1zM18 15h1v1h-1zM19 15h1v1h-1zM0 16h1v1h-1zM2 16h1v1h-1zM3 16h1v1h-1zM4 16h1v1h-1zM6 16h1v1h-1zM10 16h1v1h-1zM11 16h1v1h-1zM13 16h1v1h-1zM14 16h1v1h-1zM16 16h1v1h-1zM17 16h1v1h-1zM20 16h1v1h-1zM0 17h1v1h-1zM2 17h1v1h-1zM3 17h1v1h-1zM4 17h1v1h-1zM6 17h1v1h-1zM8 17h1v1h-1zM9 17h1v1h-1zM12 17h1v1h-1zM15 17h1v1h-1zM17 17h1v1h-1zM18 17h1v1h-1zM19 17h1v1h-1zM0 18h1v1h-1zM2 18h1v1h-1zM3 18h1v1h-1zM4 18h1v1h-1zM6 18h1v1h-1zM9 18h1v1h-1zM10 18h1v1h-1zM12 18h1v1h-1zM13 18h1v1h-1zM15 18h1v1h-1zM16 18h1v1h-1zM19 18h1v1h-1zM20 18h1v1h-1zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h1v1h-1zM11 19h1v1h-1zM14 19h1v1h-1zM16 19h1v1h-1zM17 19h1v1h-1zM19 19h1v1h-1zM0 20h1v1h-1zM1 20h1v1h-1zM2 20h1v1h-1zM3 20h1v1h-1zM4 20h1v1h-1zM5 20h1v1h-1zM6 20h1v1h-1zM8 20h1v1h-1zM9 20h1v1h-1zM11 20h1v1h-1zM12 20h1v1h-1zM14 20h1v1h-1zM15 20h1v1h-1zM17 20h1v1h-1zM18 20h1v1h-1zM20 20h1v1h-1z"
                fill="#0f1a4a"
              />
              <rect x="8.5" y="8.5" width="4" height="4" rx="1" fill="#5b3fc4" stroke="#ffffff" strokeWidth="0.6" />
            </svg>
          </div>
          <div className="[display:flex] [flex-direction:column] [gap:10px]">
            <div className="[display:flex] [gap:10px] [align-items:center] [flex-wrap:wrap]">
              <b className="[font-size:22px] [font-weight:800]">{t("Элсэх QR")}</b>
              <code className="[align-self:flex-start] [font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#5b3fc4] [background:#f4f0fe] [padding:3px_8px] [border-radius:6px]">
                {"/join/<slug>"}
              </code>
            </div>
            <span className="[font-size:14.5px] [color:#4a5272] [line-height:1.55]">
              {t("Байгууллага бүр нэг тогтмол QR-тэй — ажилтан уншуулж, маягтаа бөглөөд хүсэлт илгээнэ.")}
            </span>
          </div>
          <div className="lp-3 [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:10px]">
            <div className="[position:relative] [padding:16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px]">
              <div className="[display:flex] [justify-content:space-between] [align-items:center]">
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
                    <path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4M7 12h10" />
                  </svg>
                </span>
                <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#b9a5f2]">{"01"}</span>
              </div>
              <b className="[font-size:14px] [font-weight:800]">{t("QR уншуулна")}</b>
            </div>
            <div className="[position:relative] [padding:16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px]">
              <div className="[display:flex] [justify-content:space-between] [align-items:center]">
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
                    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5" />
                  </svg>
                </span>
                <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#b9a5f2]">{"02"}</span>
              </div>
              <b className="[font-size:14px] [font-weight:800]">{t("Маягтаа бөглөнө")}</b>
            </div>
            <div className="[position:relative] [padding:16px] [border-radius:18px] [background:#ffffff] [border:1px_solid_#e6eaf5] [display:flex] [flex-direction:column] [gap:10px]">
              <div className="[display:flex] [justify-content:space-between] [align-items:center]">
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
                    <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
                  </svg>
                </span>
                <span className="[font-family:var(--font-landing-mono)] [font-size:12px] [font-weight:600] [color:#b9a5f2]">{"03"}</span>
              </div>
              <b className="[font-size:14px] [font-weight:800]">{t("Хүсэлт илгээнэ")}</b>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
